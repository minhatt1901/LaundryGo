import { OrderStatus, Shift } from '@prisma/client';
import { prisma } from '../config/prisma';
import {
  emitOrderStatusChanged,
  emitShipperJobAvailable,
  emitSlotUpdated,
} from '../config/socket';
import { AppError } from '../middlewares/errorHandler';
import { getTodayDateStr } from '../utils/geo';
import { ORDER_INCLUDE } from './order.service';
import { canTransitionOrderStatus } from './order-transitions';
import { calculateLaundryTotal } from './pricing';

function getDateOffsetFrom(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function getOwnedShop(ownerId: string) {
  const shop = await prisma.laundryShop.findUnique({ where: { ownerId } });
  if (!shop) {
    throw new AppError(404, 'Không tìm thấy tiệm giặt của bạn', 'SHOP_NOT_FOUND');
  }
  return shop;
}

export async function getOwnerDashboard(ownerId: string) {
  const shop = await getOwnedShop(ownerId);
  const today = getTodayDateStr();
  const tomorrow = getDateOffsetFrom(today, 1);
  const shifts: Shift[] = [Shift.MORNING, Shift.AFTERNOON, Shift.EVENING];

  const slots = [];
  for (const date of [today, tomorrow]) {
    for (const shift of shifts) {
      const slot = await prisma.timeSlot.upsert({
        where: { shopId_date_shift: { shopId: shop.id, date, shift } },
        update: {},
        create: { shopId: shop.id, date, shift, maxSlots: 8, bookedSlots: 0 },
      });
      slots.push({
        id: slot.id,
        shopId: slot.shopId,
        date: slot.date,
        shift: slot.shift,
        maxSlots: slot.maxSlots,
        bookedSlots: slot.bookedSlots,
        availableSlots: Math.max(0, slot.maxSlots - slot.bookedSlots),
      });
    }
  }

  return {
    shop: {
      id: shop.id,
      name: shop.name,
      address: shop.address,
      isOpen: shop.isOpen,
    },
    slots,
  };
}

export async function updateShopSlot(
  ownerId: string,
  input: { date: string; shift: Shift; maxSlots: number }
) {
  const shop = await getOwnedShop(ownerId);

  const existing = await prisma.timeSlot.findUnique({
    where: {
      shopId_date_shift: {
        shopId: shop.id,
        date: input.date,
        shift: input.shift,
      },
    },
  });

  if (existing && input.maxSlots < existing.bookedSlots) {
    throw new AppError(
      400,
      `Không thể giảm giới hạn xuống dưới số đơn đã đặt (${existing.bookedSlots})`,
      'INVALID_MAX_SLOTS'
    );
  }

  const slot = await prisma.timeSlot.upsert({
    where: {
      shopId_date_shift: {
        shopId: shop.id,
        date: input.date,
        shift: input.shift,
      },
    },
    update: { maxSlots: input.maxSlots },
    create: {
      shopId: shop.id,
      date: input.date,
      shift: input.shift,
      maxSlots: input.maxSlots,
      bookedSlots: 0,
    },
  });

  const payload = {
    id: slot.id,
    shopId: slot.shopId,
    date: slot.date,
    shift: slot.shift,
    maxSlots: slot.maxSlots,
    bookedSlots: slot.bookedSlots,
    availableSlots: Math.max(0, slot.maxSlots - slot.bookedSlots),
  };

  emitSlotUpdated({
    shopId: slot.shopId,
    timeSlotId: slot.id,
    date: slot.date,
    shift: slot.shift,
    availableSlots: payload.availableSlots,
    maxSlots: slot.maxSlots,
  });

  return { slot: payload };
}

export async function listOwnerOrders(ownerId: string) {
  const shop = await getOwnedShop(ownerId);
  const orders = await prisma.order.findMany({
    where: { shopId: shop.id },
    orderBy: { createdAt: 'desc' },
    include: ORDER_INCLUDE,
  });
  return { orders };
}

export async function updateOwnerOrderStatus(
  ownerId: string,
  orderId: string,
  input: { status: OrderStatus; actualWeightKg?: number; note?: string }
) {
  const shop = await getOwnedShop(ownerId);
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    include: { service: true },
  });

  if (!existing || existing.shopId !== shop.id) {
    throw new AppError(404, 'Không tìm thấy đơn hàng của tiệm', 'ORDER_NOT_FOUND');
  }

  if (
    input.status !== OrderStatus.WASHING &&
    input.status !== OrderStatus.READY_FOR_RETURN
  ) {
    throw new AppError(
      400,
      'Chủ tiệm chỉ có thể chuyển sang WASHING hoặc READY_FOR_RETURN',
      'INVALID_OWNER_STATUS'
    );
  }

  if (!canTransitionOrderStatus(existing.status, input.status)) {
    throw new AppError(
      400,
      `Không thể chuyển trạng thái từ ${existing.status} sang ${input.status}`,
      'INVALID_TRANSITION'
    );
  }

  const nextWeight =
    input.status === OrderStatus.WASHING && input.actualWeightKg !== undefined
      ? input.actualWeightKg
      : existing.actualWeightKg;

  const nextTotal =
    nextWeight !== null
      ? calculateLaundryTotal(
          nextWeight,
          existing.service.minQuantity,
          existing.unitPrice,
          existing.shippingFee
        )
      : existing.totalAmount;

  const order = await prisma.order.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      actualWeightKg: nextWeight,
      totalAmount: nextTotal,
      history: {
        create: {
          status: input.status,
          actorId: ownerId,
          note:
            input.note ??
            (input.status === OrderStatus.WASHING
              ? 'Chủ tiệm xác nhận nhận đồ và bắt đầu giặt'
              : 'Đồ đã giặt xong, chờ shipper giao trả'),
        },
      },
    },
    include: ORDER_INCLUDE,
  });

  emitOrderStatusChanged(shop.id, {
    orderId: order.id,
    status: order.status,
    actualWeightKg: order.actualWeightKg,
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt.toISOString(),
  });

  if (order.status === OrderStatus.READY_FOR_RETURN) {
    emitShipperJobAvailable({
      orderId: order.id,
      code: order.code,
      jobType: 'RETURN',
      shopName: shop.name,
      pickupAddress: order.pickupAddress,
      distanceKm: order.distanceKm,
      shippingFee: order.shippingFee,
    });
  }

  return { order };
}
