import { OrderStatus } from '@prisma/client';

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PICKUP: [OrderStatus.PICKUP_ASSIGNED, OrderStatus.CANCELLED],
  PICKUP_ASSIGNED: [OrderStatus.PICKED_UP, OrderStatus.CANCELLED],
  PICKED_UP: [OrderStatus.WASHING],
  WASHING: [OrderStatus.READY_FOR_RETURN],
  READY_FOR_RETURN: [OrderStatus.DELIVERING_RETURN],
  DELIVERING_RETURN: [OrderStatus.COMPLETED],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function canMockPayOrder(params: {
  paymentMethod: 'COD' | 'MOCK_QR';
  paymentStatus: 'UNPAID' | 'PAID';
  status: OrderStatus;
  actualWeightKg: number | null;
}): boolean {
  if (params.paymentMethod !== 'MOCK_QR') return false;
  if (params.paymentStatus !== 'UNPAID') return false;
  if (params.actualWeightKg === null) return false;
  return (
    params.status === OrderStatus.PICKED_UP ||
    params.status === OrderStatus.WASHING ||
    params.status === OrderStatus.READY_FOR_RETURN ||
    params.status === OrderStatus.DELIVERING_RETURN
  );
}
