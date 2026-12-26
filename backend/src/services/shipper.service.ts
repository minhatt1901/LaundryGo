import { OrderStatus, PaymentStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { emitOrderStatusChanged } from '../config/socket';
import { AppError } from '../middlewares/errorHandler';
import { ORDER_INCLUDE } from './order.service';
import { calculateLaundryTotal } from './pricing';

export async function listAvailableJobs() {
  const jobs = await prisma.order.findMany({
    where: {
      OR: [
        { status: OrderStatus.PENDING_PICKUP, pickupShipperId: null },
        { status: OrderStatus.READY_FOR_RETURN, returnShipperId: null },
      ],
    },
    orderBy: { createdAt: 'asc' },
    include: ORDER_INCLUDE,
  });
  return { jobs };
}

export async function listMyJobs(shipperId: string) {
  const jobs = await prisma.order.findMany({
    where: {
      OR: [
        { pickupShipperId: shipperId, status: OrderStatus.PICKUP_ASSIGNED },
        { returnShipperId: shipperId, status: OrderStatus.DELIVERING_RETURN },
      ],
    },
    orderBy: { updatedAt: 'desc' },
    include: ORDER_INCLUDE,
  });
  return { jobs };
}

export async function acceptPickup(shipperId: string, orderId: string) {
  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: OrderStatus.PENDING_PICKUP,
      pickupShipperId: null,
    },
    data: {
      status: OrderStatus.PICKUP_ASSIGNED,
      pickupShipperId: shipperId,
    },
  });

  if (result.count === 0) {
    throw new AppError(
      409,
      'Cuốc lấy đồ đã được shipper khác nhận hoặc không khả dụng',
      'JOB_UNAVAILABLE'
    );
  }

  await prisma.orderStatusHistory.create({
    data: {
      orderId,
      status: OrderStatus.PICKUP_ASSIGNED,
      actorId: shipperId,
      note: 'Shipper đã nhận cuốc lấy đồ',
    },
  });

  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });

  emitOrderStatusChanged(order.shopId, {
    orderId: order.id,
    status: order.status,
    actualWeightKg: order.actualWeightKg,
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt.toISOString(),
  });

  return { order };
}

export async function confirmPickup(
  shipperId: string,
  orderId: string,
  input: { actualWeightKg: number; pickupNote?: string }
) {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    include: { service: true },
  });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy đơn hàng', 'ORDER_NOT_FOUND');
  }
  if (
    existing.pickupShipperId !== shipperId ||
    existing.status !== OrderStatus.PICKUP_ASSIGNED
  ) {
    throw new AppError(
      400,
      'Bạn không giữ cuốc lấy đồ này hoặc trạng thái không hợp lệ',
      'INVALID_PICKUP_STATE'
    );
  }

  const totalAmount = calculateLaundryTotal(
    input.actualWeightKg,
    existing.service.minQuantity,
    existing.unitPrice,
    existing.shippingFee
  );

  const order = await prisma.order.update({
    where: { id: orderId },
    data: {
      status: OrderStatus.PICKED_UP,
      actualWeightKg: input.actualWeightKg,
      totalAmount,
      pickupNote: input.pickupNote ?? existing.pickupNote,
      history: {
        create: {
          status: OrderStatus.PICKED_UP,
          actorId: shipperId,
          note: `Shipper đã lấy đồ & cân thực tế ${input.actualWeightKg} kg`,
        },
      },
    },
    include: ORDER_INCLUDE,
  });

  emitOrderStatusChanged(order.shopId, {
    orderId: order.id,
    status: order.status,
    actualWeightKg: order.actualWeightKg,
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt.toISOString(),
  });

  return { order };
}

export async function acceptReturn(shipperId: string, orderId: string) {
  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: OrderStatus.READY_FOR_RETURN,
      returnShipperId: null,
    },
    data: {
      status: OrderStatus.DELIVERING_RETURN,
      returnShipperId: shipperId,
    },
  });

  if (result.count === 0) {
    throw new AppError(
      409,
      'Cuốc trả đồ đã được shipper khác nhận hoặc không khả dụng',
      'JOB_UNAVAILABLE'
    );
  }

  await prisma.orderStatusHistory.create({
    data: {
      orderId,
      status: OrderStatus.DELIVERING_RETURN,
      actorId: shipperId,
      note: 'Shipper đã nhận cuốc giao trả đồ',
    },
  });

  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });

  emitOrderStatusChanged(order.shopId, {
    orderId: order.id,
    status: order.status,
    actualWeightKg: order.actualWeightKg,
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt.toISOString(),
  });

  return { order };
}

export async function completeReturn(shipperId: string, orderId: string) {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy đơn hàng', 'ORDER_NOT_FOUND');
  }
  if (
    existing.returnShipperId !== shipperId ||
    existing.status !== OrderStatus.DELIVERING_RETURN
  ) {
    throw new AppError(
      400,
      'Bạn không giữ cuốc trả đồ này hoặc trạng thái không hợp lệ',
      'INVALID_RETURN_STATE'
    );
  }

  const nextPaymentStatus =
    existing.paymentStatus === PaymentStatus.UNPAID
      ? PaymentStatus.PAID
      : existing.paymentStatus;

  const order = await prisma.order.update({
    where: { id: orderId },
    data: {
      status: OrderStatus.COMPLETED,
      paymentStatus: nextPaymentStatus,
      history: {
        create: {
          status: OrderStatus.COMPLETED,
          actorId: shipperId,
          note:
            existing.paymentStatus === PaymentStatus.PAID
              ? 'Shipper đã giao trả đồ (khách đã thanh toán QR trước đó)'
              : 'Shipper đã giao trả đồ và xác nhận thu tiền tại cửa',
        },
      },
    },
    include: ORDER_INCLUDE,
  });

  emitOrderStatusChanged(order.shopId, {
    orderId: order.id,
    status: order.status,
    actualWeightKg: order.actualWeightKg,
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt.toISOString(),
  });

  return { order };
}
