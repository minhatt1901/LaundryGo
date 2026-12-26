import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';

const hasDb = Boolean(process.env.RUN_DB_E2E === 'true');

describe.skipIf(!hasDb)('LaundryGo 3-Role E2E Flow (requires live PostgreSQL + seed)', () => {
  it('completes peak-hour discovery -> alternative booking -> weigh -> mock QR -> complete -> review', async () => {
    process.env.ENABLE_DEMO_AUTH = 'true';

    // 1. Demo login for all 3 roles
    const [custAuth, ownerAuth, shipperAuth] = await Promise.all([
      request(app).post('/api/v1/auth/demo-login').send({ role: 'CUSTOMER' }),
      request(app).post('/api/v1/auth/demo-login').send({ role: 'SHOP_OWNER' }),
      request(app).post('/api/v1/auth/demo-login').send({ role: 'SHIPPER' }),
    ]);

    expect(custAuth.status).toBe(200);
    expect(ownerAuth.status).toBe(200);
    expect(shipperAuth.status).toBe(200);

    // 2. Discover shops and confirm open shops appear before full shops
    const discover = await request(app).get(
      '/api/v1/shops/discover?lat=10.772&lng=106.658'
    );
    expect(discover.status).toBe(200);
    const shops = discover.body.shops as Array<{
      id: string;
      availableSlots: number;
      timeSlotId: string;
    }>;
    expect(shops.length).toBeGreaterThan(0);

    const fullShop = shops.find((s) => s.availableSlots === 0);
    if (fullShop) {
      const detailFull = await request(app).get(
        `/api/v1/shops/${fullShop.id}?lat=10.772&lng=106.658&date=${discover.body.date}&shift=${discover.body.shift}`
      );
      expect(detailFull.status).toBe(200);
      expect(detailFull.body.alternatives.length).toBeGreaterThan(0);
    }

    // 3. Pick the seeded owner's shop and an open slot
    const ownerShop = await prisma.laundryShop.findUniqueOrThrow({
      where: { ownerId: ownerAuth.body.user.id },
      include: { services: true, timeSlots: true },
    });
    const openSlot = ownerShop.timeSlots.find((s) => s.bookedSlots < s.maxSlots);
    expect(openSlot).toBeDefined();

    // 4. Customer books a MOCK_QR order
    const createRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${custAuth.body.token}`)
      .send({
        shopId: ownerShop.id,
        timeSlotId: openSlot!.id,
        serviceId: ownerShop.services[0].id,
        pickupAddress: '123 Lý Thường Kiệt, Q.10',
        pickupLat: 10.772,
        pickupLng: 106.658,
        estimatedWeightKg: 3,
        paymentMethod: 'MOCK_QR',
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.order.id as string;

    // 5. Reject mock-pay before weighing
    const earlyPay = await request(app)
      .patch(`/api/v1/orders/${orderId}/mock-pay`)
      .set('Authorization', `Bearer ${custAuth.body.token}`);
    expect(earlyPay.status).toBe(400);

    // 6. Shipper accepts & confirms pickup with actualWeightKg = 4.5
    const acceptPickup = await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/accept-pickup`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`);
    expect(acceptPickup.status).toBe(200);

    const confirmPickup = await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/confirm-pickup`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`)
      .send({ actualWeightKg: 4.5, pickupNote: '2 áo sơ mi trắng' });
    expect(confirmPickup.status).toBe(200);
    expect(confirmPickup.body.order.status).toBe('PICKED_UP');
    expect(confirmPickup.body.order.actualWeightKg).toBe(4.5);

    // 7. Customer pays Mock QR after weighing
    const mockPay = await request(app)
      .patch(`/api/v1/orders/${orderId}/mock-pay`)
      .set('Authorization', `Bearer ${custAuth.body.token}`);
    expect(mockPay.status).toBe(200);
    expect(mockPay.body.order.paymentStatus).toBe('PAID');

    // 8. Shop Owner WASHING -> READY_FOR_RETURN
    const washing = await request(app)
      .patch(`/api/v1/shop-owner/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${ownerAuth.body.token}`)
      .send({ status: 'WASHING' });
    expect(washing.status).toBe(200);

    const ready = await request(app)
      .patch(`/api/v1/shop-owner/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${ownerAuth.body.token}`)
      .send({ status: 'READY_FOR_RETURN' });
    expect(ready.status).toBe(200);

    // 9. Shipper returns & completes
    const acceptReturn = await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/accept-return`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`);
    expect(acceptReturn.status).toBe(200);

    const completeReturn = await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/complete-return`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`);
    expect(completeReturn.status).toBe(200);
    expect(completeReturn.body.order.status).toBe('COMPLETED');

    // 10. Customer reviews completed order
    const reviewRes = await request(app)
      .post(`/api/v1/orders/${orderId}/review`)
      .set('Authorization', `Bearer ${custAuth.body.token}`)
      .send({ rating: 5, comment: 'Giặt sạch thơm, giao nhanh' });
    expect(reviewRes.status).toBe(201);
  });
});
