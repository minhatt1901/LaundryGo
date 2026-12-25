import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { app } from '../src/app';

describe('Auth API & Role Guardrails', () => {
  it('forces CUSTOMER role even when register payload requests SHOP_OWNER', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: `sv_${Date.now()}@test.com`,
        password: 'password123',
        fullName: 'Sinh Vien Moi',
        phone: '0901234567',
        role: 'SHOP_OWNER',
      });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
    expect(res.body.token).toBeTruthy();
  });

  it('returns 403 for demo-login when ENABLE_DEMO_AUTH is false', async () => {
    const prev = process.env.ENABLE_DEMO_AUTH;
    process.env.ENABLE_DEMO_AUTH = 'false';
    const res = await request(app)
      .post('/api/v1/auth/demo-login')
      .send({ role: 'SHIPPER' });
    process.env.ENABLE_DEMO_AUTH = prev;
    expect(res.status).toBe(403);
  });

  it('logs in seeded customer and returns current profile via /auth/me', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'customer@laundrygo.demo',
      password: 'password123',
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('customer@laundrygo.demo');
  });
});
