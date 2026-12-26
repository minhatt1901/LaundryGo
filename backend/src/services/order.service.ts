import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Role,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import {
  emitOrderStatusChanged,
  emitShipperJobAvailable,
  emitSlotUpdated,
} from '../config/socket';
import { AppError } from '../middlewares/errorHandler';
import { calculateHaversineKm, calculateShippingFee } from '../utils/geo';
import { calculateLaundryTotal, generateOrderCode } from './pricing';
import { canMockPayOrder } from './order-transitions';

export const ORDER_INCLUDE = {
  shop: {
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
      lat: true,
      lng: true,
    },
  },
  service: true,
  timeSlot: true,
  customer: {
    select: { id: true, fullName: true, phone: true },
  },
  history: {
    orderBy: { createdAt: 'asc' as const },
  },
  review: true,
};

function serializeOrder<T extends { timeSlot?: { maxSlots: number; bookedSlots: number } }>(
  order: T
) {
  if (!order.timeSlot) return order;
  return {
    ...order,
    timeSlot: {
      ...order.timeSlot,
      availableSlots: Math.max(
        0,
        order.timeSlot.maxSlots - order.timeSlot.bookedSlots
      ),
    },
  };
}

export async function createOrder(
  customerId: string,
  input: {
    shopId: string;
    timeSlotId: string;
    serviceId: string;
    pickupAddress: string;
    pickupLat: number;
    pickupLng: number;
    estimatedWeightKg: number;
    paymentMethod: PaymentMethod;
    pickupNote?: string;
  }
) {
  const [shop, service] = await Promise.all([
    prisma.laundryShop.findUnique({ where: { id: input.shopId } }),
    prisma.shopService.findUnique({ where: { id: input.serviceId } }),
  ]);

  if (!shop || !shop.isOpen) {
    throw new AppError(404, 'Tiệm giặt không tồn tại hoặc đã đóng cửa', 'SHOP_NOT_FOUND');
  }
  if (!service || service.shopId !== shop.id) {
    throw new AppError(400, 'Dịch vụ không thuộc tiệm giặt đã chọn', 'INVALID_SERVICE');
  }

  const distanceKm = calculateHaversineKm(
    input.pickupLat,
    input.pickupLng,
    shop.lat,
    shop.lng
  );
  const shippingFee = calculateShippingFee(distanceKm);
  const totalAmount = calculateLaundryTotal(
    input.estimatedWeightKg,
    service.minQuantity,
    service.price,
    shippingFee
  );
  const estimatedReturnAt = new Date(
    Date.now() + shop.turnaroundHours * 60 * 60 * 1000
  );

  const { createdOrder, updatedSlot } = await prisma.$transaction(async (tx) => {
    // Atomic conditional increment to prevent overbooking
    const updatedRows = await tx.$queryRaw<
      Array<{
        id: string;
        shopId: string;
        date: string;
        shift: 'MORNING' | 'AFTERNOON' | 'EVENING';
        maxSlots: number;
        bookedSlots: number;
      }>
    >`
      UPDATE "TimeSlot"
      SET "bookedSlots" = "bookedSlots" + 1
      WHERE "id" = ${input.timeSlotId}
        AND "shopId" = ${shop.id}
        AND "bookedSlots" < "maxSlots"
      RETURNING "id", "shopId", "date", "shift", "maxSlots", "bookedSlots"
    `;

    if (updatedRows.length === 0) {
      throw new AppError(
        409,
        'Ca này đã kín slot, vui lòng chọn tiệm hoặc ca khác',
        'SLOT_FULL'
      );
    }

    const order = await tx.order.create({
      data: {
        code: generateOrderCode(),
        customerId,
        shopId: shop.id,
        timeSlotId: input.timeSlotId,
        serviceId: service.id,
        pickupAddress: input.pickupAddress,
        pickupLat: input.pickupLat,
        pickupLng: input.pickupLng,
        distanceKm,
        estimatedWeightKg: input.estimatedWeightKg,
        unitPrice: service.price,
        shippingFee,
        totalAmount,
        paymentMethod: input.paymentMethod,
        paymentStatus: PaymentStatus.UNPAID,
        status: OrderStatus.PENDING_PICKUP,
        pickupNote: input.pickupNote ?? null,
        estimatedReturnAt,
        history: {
          create: {
            status: OrderStatus.PENDING_PICKUP,
            actorId: customerId,
            note: 'Khách hàng đã đặt đơn và giữ slot',
          },
        },
      },
      include: ORDER_INCLUDE,
    });

    return { createdOrder: order, updatedSlot: updatedRows[0] };
  });

  emitSlotUpdated({
    shopId: updatedSlot.shopId,
    timeSlotId: updatedSlot.id,
    date: updatedSlot.date,
    shift: updatedSlot.shift,
    availableSlots: Math.max(0, updatedSlot.maxSlots - updatedSlot.bookedSlots),
    maxSlots: updatedSlot.maxSlots,
  });

  emitShipperJobAvailable({
    orderId: createdOrder.id,
    code: createdOrder.code,
    jobType: 'PICKUP',
    shopName: shop.name,
    pickupAddress: createdOrder.pickupAddress,
    distanceKm: createdOrder.distanceKm,
    shippingFee: createdOrder.shippingFee,
  });

  return { order: serializeOrder(createdOrder) };
}

export async function listCustomerOrders(customerId: string) {
  const orders = await prisma.order.findMany({
    where: { customerId },
    orderBy: { createdAt: 'desc' },
    include: ORDER_INCLUDE,
  });
  return { orders: orders.map(serializeOrder) };
}

export async function getOrderById(
  orderId: string,
  requester: { userId: string; role: Role; shopId?: string | null }
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: ORDER_INCLUDE,
  });

  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng', 'ORDER_NOT_FOUND');
  }

  const isOwner = requester.role === Role.SHOP_OWNER && order.shopId === requester.shopId;
  const isCustomer = requester.role === Role.CUSTOMER && order.customerId === requester.userId;
  const isShipper =
    requester.role === Role.SHIPPER &&
    (order.pickupShipperId === requester.userId ||
      order.returnShipperId === requester.userId ||
      order.status === OrderStatus.PENDING_PICKUP ||
      order.status === OrderStatus.READY_FOR_RETURN);

  if (!isOwner && !isCustomer && !isShipper) {
    throw new AppError(403, 'Bạn không có quyền xem đơn hàng này', 'FORBIDDEN');
  }

  return { order: serializeOrder(order) };
}

export async function cancelOrder(orderId: string, customerId: string) {
  const { cancelledOrder, updatedSlot } = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({ where: { id: orderId } });
    if (!existing) {
      throw new AppError(404, 'Không tìm thấy đơn hàng', 'ORDER_NOT_FOUND');
    }
    if (existing.customerId !== customerId) {
      throw new AppError(403, 'Bạn không có quyền hủy đơn hàng này', 'FORBIDDEN');
    }
    if (
      existing.status !== OrderStatus.PENDING_PICKUP &&
      existing.status !== OrderStatus.PICKUP_ASSIGNED
    ) {
      throw new AppError(
        400,
        'Không thể hủy đơn sau khi shipper đã lấy đồ',
        'CANNOT_CANCEL'
      );
    }

    const order = await tx.order.update({
      where: { id: existing.id },
      data: {
        status: OrderStatus.CANCELLED,
        history: {
          create: {
            status: OrderStatus.CANCELLED,
            actorId: customerId,
            note: 'Khách hàng hủy đơn và hoàn slot',
          },
        },
      },
      include: ORDER_INCLUDE,
    });

    const slotRows = await tx.$queryRaw<
      Array<{
        id: string;
        shopId: string;
        date: string;
        shift: 'MORNING' | 'AFTERNOON' | 'EVENING';
        maxSlots: number;
        bookedSlots: number;
      }>
    >`
      UPDATE "TimeSlot"
      SET "bookedSlots" = GREATEST("bookedSlots" - 1, 0)
      WHERE "id" = ${existing.timeSlotId}
      RETURNING "id", "shopId", "date", "shift", "maxSlots", "bookedSlots"
    `;

    return { cancelledOrder: order, updatedSlot: slotRows[0] };
  });

  if (updatedSlot) {
    emitSlotUpdated({
      shopId: updatedSlot.shopId,
      timeSlotId: updatedSlot.id,
      date: updatedSlot.date,
      shift: updatedSlot.shift,
      availableSlots: Math.max(0, updatedSlot.maxSlots - updatedSlot.bookedSlots),
      maxSlots: updatedSlot.maxSlots,
    });
  }

  emitOrderStatusChanged(cancelledOrder.shopId, {
    orderId: cancelledOrder.id,
    status: cancelledOrder.status,
    actualWeightKg: cancelledOrder.actualWeightKg,
    totalAmount: cancelledOrder.totalAmount,
    paymentStatus: cancelledOrder.paymentStatus,
    updatedAt: cancelledOrder.updatedAt.toISOString(),
  });

  return { order: serializeOrder(cancelledOrder) };
}

export async function mockPayOrder(orderId: string, customerId: string) {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy đơn hàng', 'ORDER_NOT_FOUND');
  }
  if (existing.customerId !== customerId) {
    throw new AppError(403, 'Bạn không có quyền thanh toán đơn này', 'FORBIDDEN');
  }
  if (
    !canMockPayOrder({
      paymentMethod: existing.paymentMethod,
      paymentStatus: existing.paymentStatus,
      status: existing.status,
      actualWeightKg: existing.actualWeightKg,
    })
  ) {
    throw new AppError(
      400,
      'Chỉ có thể thanh toán QR giả lập sau khi đã cân đồ thực tế và đơn chưa thanh toán',
      'MOCK_PAY_NOT_ALLOWED'
    );
  }

  const order = await prisma.order.update({
    where: { id: existing.id },
    data: {
      paymentStatus: PaymentStatus.PAID,
      history: {
        create: {
          status: existing.status,
          actorId: customerId,
          note: 'Khách hàng xác nhận thanh toán QR giả lập',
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

  return { order: serializeOrder(order) };
}

export async function createOrderReview(
  orderId: string,
  customerId: string,
  input: { rating: number; comment?: string }
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { review: true },
  });

  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng', 'ORDER_NOT_FOUND');
  }
  if (order.customerId !== customerId) {
    throw new AppError(403, 'Bạn không có quyền đánh giá đơn này', 'FORBIDDEN');
  }
  if (order.status !== OrderStatus.COMPLETED) {
    throw new AppError(
      400,
      'Chỉ có thể đánh giá sau khi đơn hàng hoàn tất',
      'ORDER_NOT_COMPLETED'
    );
  }
  if (order.review) {
    throw new AppError(409, 'Đơn hàng này đã được đánh giá', 'ALREADY_REVIEWED');
  }

  const review = await prisma.$transaction(async (tx) => {
    const created = await tx.review.create({
      data: {
        orderId: order.id,
        customerId,
        shopId: order.shopId,
        rating: input.rating,
        comment: input.comment ?? null,
      },
    });

    const agg = await tx.review.aggregate({
      where: { shopId: order.shopId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await tx.laundryShop.update({
      where: { id: order.shopId },
      data: {
        ratingAvg: Math.round((agg._avg.rating ?? 5) * 10) / 10,
        ratingCount: agg._count.rating,
      },
    });

    return created;
  });

  return { review };
}
