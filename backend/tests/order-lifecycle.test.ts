import { describe, it, expect } from 'vitest';
import { OrderStatus } from '@prisma/client';
import {
  canMockPayOrder,
  canTransitionOrderStatus,
} from '../src/services/order-transitions';

describe('Order lifecycle transitions & Mock QR guardrails', () => {
  it('enforces valid order status transitions and rejects illegal jumps', () => {
    expect(
      canTransitionOrderStatus(
        OrderStatus.PENDING_PICKUP,
        OrderStatus.PICKUP_ASSIGNED
      )
    ).toBe(true);
    expect(
      canTransitionOrderStatus(OrderStatus.PICKED_UP, OrderStatus.WASHING)
    ).toBe(true);
    expect(
      canTransitionOrderStatus(
        OrderStatus.WASHING,
        OrderStatus.READY_FOR_RETURN
      )
    ).toBe(true);
    expect(
      canTransitionOrderStatus(OrderStatus.PICKED_UP, OrderStatus.CANCELLED)
    ).toBe(false);
    expect(
      canTransitionOrderStatus(OrderStatus.PENDING_PICKUP, OrderStatus.COMPLETED)
    ).toBe(false);
    expect(
      canTransitionOrderStatus(OrderStatus.COMPLETED, OrderStatus.WASHING)
    ).toBe(false);
  });

  it('allows MOCK_QR payment only after actualWeightKg is recorded and while unpaid', () => {
    expect(
      canMockPayOrder({
        paymentMethod: 'MOCK_QR',
        paymentStatus: 'UNPAID',
        status: OrderStatus.PENDING_PICKUP,
        actualWeightKg: null,
      })
    ).toBe(false);

    expect(
      canMockPayOrder({
        paymentMethod: 'COD',
        paymentStatus: 'UNPAID',
        status: OrderStatus.PICKED_UP,
        actualWeightKg: 4.5,
      })
    ).toBe(false);

    expect(
      canMockPayOrder({
        paymentMethod: 'MOCK_QR',
        paymentStatus: 'PAID',
        status: OrderStatus.WASHING,
        actualWeightKg: 4.5,
      })
    ).toBe(false);

    expect(
      canMockPayOrder({
        paymentMethod: 'MOCK_QR',
        paymentStatus: 'UNPAID',
        status: OrderStatus.PICKED_UP,
        actualWeightKg: 4.5,
      })
    ).toBe(true);

    expect(
      canMockPayOrder({
        paymentMethod: 'MOCK_QR',
        paymentStatus: 'UNPAID',
        status: OrderStatus.READY_FOR_RETURN,
        actualWeightKg: 4.5,
      })
    ).toBe(true);
  });
});
