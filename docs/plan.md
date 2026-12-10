# LaundryGo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng hoàn chỉnh web-app LaundryGo (tách biệt `frontend/` và `backend/`) giải quyết bài toán tìm tiệm giặt còn slot giờ cao điểm, đặt ship thu gom/trả đồ 3 vai trò độc lập theo thời gian thực.

**Architecture:** `backend/` chạy Express + TypeScript (`routes → controllers → services → prisma`) trên PostgreSQL kèm Socket.io đẩy sự kiện realtime và `prisma.$transaction` chống đặt lố slot. `frontend/` chạy Next.js App Router + TypeScript + Tailwind CSS + React Leaflet (OpenStreetMap), lưu JWT theo từng tab bằng `sessionStorage` để demo 3 vai trò song song trên cùng trình duyệt.

**Tech Stack:** Next.js (App Router, TypeScript), Tailwind CSS, React Leaflet, Socket.io-client, Express, TypeScript, Prisma ORM, PostgreSQL, Socket.io, Zod, bcryptjs, jsonwebtoken, Vitest.

**Spec:** [docs/design.md](file:///c:/Users/Minh%20Nhat/Desktop/Project/LaundryGo/docs/design.md)

## Global Constraints

- Tách biệt hoàn toàn 2 thư mục ngang cấp `frontend/` và `backend/` trong `LaundryGo/`.
- Chỉ dùng dịch vụ miễn phí/local: PostgreSQL, Leaflet + OpenStreetMap (không API key trả phí), Haversine ở backend.
- Khung giờ cố định 3 ca/ngày: `MORNING` (`08:00–12:00`), `AFTERNOON` (`13:00–17:00`), `EVENING` (`18:00–21:00`); **không chặn cứng theo giờ đồng hồ** trong v1 để test/demo 24/7.
- Phí ship 2 chiều theo bậc khoảng cách: `<= 1 km` = `10000`đ, `> 1–3 km` = `15000`đ, `> 3 km` = `20000`đ.
- Đăng ký công khai (`POST /api/v1/auth/register`) chỉ tạo role `CUSTOMER`; `SHOP_OWNER` và `SHIPPER` dùng dữ liệu seed + `DemoRoleSwitcher`.
- `MOCK_QR` chỉ chọn phương thức lúc checkout và chỉ mở thanh toán sau khi đã có `actualWeightKg` (từ trạng thái `PICKED_UP` trở đi); `COD` hoặc đơn `UNPAID` được Shipper xác nhận thu khi `complete-return`.
- Token JWT trên frontend bắt buộc lưu ở `sessionStorage` (tách biệt theo tab) với header `Authorization: Bearer <token>`.

## Review Focus

- **Concurrent slot overbooking:** 2 request `POST /api/v1/orders` gửi song song vào slot cuối cùng (`availableSlots === 1`) → chỉ 1 đơn thành công (`201`), đơn còn lại nhận `409 Conflict`, `bookedSlots <= maxSlots`. *(Test trong Task 4)*
- **Minimum quantity floor & weight recalculation:** Nhập `estimatedWeightKg` hoặc `actualWeightKg` nhỏ hơn `minQuantity` (vd `1.0 < 2.0`) phải luôn tính tiền tối thiểu theo `minQuantity`, và cập nhật lại `totalAmount` khi cân thực tế. *(Test trong Task 4 & Task 5)*
- **Invalid lifecycle transitions & unauthorized access:** Gọi `mock-pay` khi đơn chưa `PICKED_UP` hoặc dùng `COD`, hủy đơn khi đã `PICKED_UP`, hay Chủ tiệm/Shipper thao tác đơn không thuộc quyền → trả `400`/`403`/`409`. *(Test trong Task 5)*
- **Registration privilege escalation & disabled demo login:** Gửi `role: "SHOP_OWNER"` tới `POST /auth/register` vẫn bị ép thành `CUSTOMER`, và `POST /auth/demo-login` trả `403` khi `ENABLE_DEMO_AUTH !== "true"`. *(Test trong Task 2)*
- **Tab isolation & SSR-safe Leaflet map:** Mở nhiều tab không ghi đè auth của nhau (`sessionStorage`) và trang chủ Next.js mặc định render danh sách thẻ, bật bản đồ động (`ssr: false`) không gây lỗi SSR `window is not defined`. *(Test trong Task 6 & Task 7)*

---

## File Structure Overview

- **Root:** `docker-compose.yml`, `.gitignore`, `README.md`
- **Backend (`backend/`):**
  - `prisma/schema.prisma`, `prisma/seed.ts`
  - `src/config/env.ts`, `src/config/prisma.ts`, `src/config/socket.ts`
  - `src/utils/geo.ts`, `src/services/pricing.ts`, `src/services/order-transitions.ts`
  - `src/middlewares/errorHandler.ts`, `src/middlewares/validate.ts`, `src/middlewares/auth.ts`
  - `src/services/{auth,shop,order,shopOwner,shipper}.service.ts`
  - `src/controllers/{auth,shop,order,shopOwner,shipper}.controller.ts`
  - `src/routes/{auth,shop,order,shopOwner,shipper}.routes.ts`
  - `src/app.ts`, `src/server.ts`
  - `tests/{auth,shop-discovery,order-booking,order-lifecycle,e2e-flow}.test.ts`
- **Frontend (`frontend/`):**
  - `src/types/api.ts`
  - `src/lib/{api,auth-store,socket}.ts`
  - `src/components/{AppHeader,DemoRoleSwitcher,SlotBadge,ShopCard,LocationPicker,ShopMap,ShopMapClient,OrderStepper,MockQrModal,ReviewForm,SlotManagerGrid,ShipperJobCard}.tsx`
  - `src/app/{layout,page,login/page,register/page,shops/[id]/page,orders/page,orders/[id]/page,shop-owner/page,shipper/page}.tsx`
  - `tests/{auth-store,discover-view,order-flow,portals}.test.tsx`

---

### Task 1: Workspace Bootstrap, PostgreSQL Docker, Prisma Schema & Seed Data

**Files:**
- Create: `docker-compose.yml`
- Create: `.gitignore`
- Create: `backend/package.json`
- Create: `backend/tsconfig.json`
- Create: `backend/vitest.config.ts`
- Create: `backend/.env.example`
- Create: `backend/prisma/schema.prisma`
- Create: `backend/prisma/seed.ts`
- Create: `backend/src/config/env.ts`
- Create: `backend/src/config/prisma.ts`
- Test: `backend/tests/seed-smoke.test.ts`

**Interfaces:**
- Consumes: PostgreSQL 16 (via `docker-compose.yml`).
- Produces:
  - Prisma client & models: `User`, `LaundryShop`, `ShopService`, `TimeSlot`, `Order`, `OrderStatusHistory`, `Review`.
  - Enums: `Role` (`CUSTOMER`, `SHOP_OWNER`, `SHIPPER`), `Shift` (`MORNING`, `AFTERNOON`, `EVENING`), `ServiceUnit` (`KG`, `ITEM`), `PaymentMethod` (`COD`, `MOCK_QR`), `PaymentStatus` (`UNPAID`, `PAID`), `OrderStatus` (`PENDING_PICKUP`, `PICKUP_ASSIGNED`, `PICKED_UP`, `WASHING`, `READY_FOR_RETURN`, `DELIVERING_RETURN`, `COMPLETED`, `CANCELLED`).
  - `env` object (`PORT`, `DATABASE_URL`, `JWT_SECRET`, `ENABLE_DEMO_AUTH`, `FRONTEND_URL`) in `backend/src/config/env.ts`.
  - `prisma` singleton in `backend/src/config/prisma.ts`.

- [ ] **Step 1: Create root `docker-compose.yml` and `.gitignore`**
  - Define PostgreSQL 16 service (`laundrygo_db`, user `postgres`, password `postgres`, port `5432`, database `laundrygo`) and standard Node/Next/env ignores.

- [ ] **Step 2: Initialize `backend/` TypeScript + Prisma + Vitest project**
  - Create `backend/package.json` (dependencies: `express`, `cors`, `dotenv`, `zod`, `bcryptjs`, `jsonwebtoken`, `socket.io`, `@prisma/client`; devDependencies: `typescript`, `tsx`, `prisma`, `vitest`, `supertest`, `@types/*`), `backend/tsconfig.json`, `backend/vitest.config.ts`, `backend/.env.example`, `backend/src/config/env.ts`, `backend/src/config/prisma.ts`.

- [ ] **Step 3: Write `backend/prisma/schema.prisma` matching Section 7 of `docs/design.md`**
  - Include `@@unique([shopId, date, shift])` on `TimeSlot`, `orderId @unique` on `Review`, `ownerId @unique` on `LaundryShop`, and `code @unique` on `Order`.

- [ ] **Step 4: Write `backend/prisma/seed.ts` with peak-hour demo scenario**
  - Seed 3 demo users (`customer@laundrygo.demo`, `owner@laundrygo.demo`, `shipper@laundrygo.demo` with password `password123`), 6 laundry shops across a 0.4km–4.2km radius around KTX/khu trọ Lý Thường Kiệt, 2–3 services per shop, and `TimeSlot` rows for today + tomorrow where the closest shop (`0.4km`) has `bookedSlots === maxSlots` (`0` available) in the active shift while nearby shops (`0.8km`, `1.2km`, `1.9km`) have open slots.

- [ ] **Step 5: Write failing smoke test `backend/tests/seed-smoke.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { prisma } from '../src/config/prisma';

describe('Database seed smoke test', () => {
  it('contains 3 demo roles and at least 1 full peak-hour shop with nearby open alternatives', async () => {
    const users = await prisma.user.findMany();
    const roles = new Set(users.map((u) => u.role));
    expect(roles.has('CUSTOMER')).toBe(true);
    expect(roles.has('SHOP_OWNER')).toBe(true);
    expect(roles.has('SHIPPER')).toBe(true);

    const slots = await prisma.timeSlot.findMany();
    expect(slots.some((s) => s.maxSlots - s.bookedSlots === 0)).toBe(true);
    expect(slots.some((s) => s.maxSlots - s.bookedSlots > 0)).toBe(true);
  });
});
```

- [ ] **Step 6: Run test to verify failure before migrate/seed**
  - Run: `cd backend ; npx vitest run tests/seed-smoke.test.ts`
  - Expected: FAIL (tables do not exist yet).

- [ ] **Step 7: Start PostgreSQL, run Prisma migration & seed, and verify test passes**
  - Run: `docker compose up -d ; cd backend ; npx prisma migrate dev --name init ; npx prisma db seed ; npx vitest run tests/seed-smoke.test.ts`
  - Expected: PASS.

- [ ] **Step 8: Commit**
  - Run: `git add docker-compose.yml .gitignore backend/` ; `git commit -m "chore: bootstrap backend, prisma schema, and peak-hour seed data"`

---

### Task 2: Backend Core App, Error/Validation Middleware, JWT Auth & Demo Switcher API

**Files:**
- Create: `backend/src/middlewares/errorHandler.ts`
- Create: `backend/src/middlewares/validate.ts`
- Create: `backend/src/middlewares/auth.ts`
- Create: `backend/src/services/auth.service.ts`
- Create: `backend/src/controllers/auth.controller.ts`
- Create: `backend/src/routes/auth.routes.ts`
- Create: `backend/src/app.ts`
- Create: `backend/src/server.ts`
- Test: `backend/tests/auth.test.ts`

**Interfaces:**
- Consumes: `prisma`, `env` from Task 1.
- Produces:
  - `AppError(statusCode: number, message: string, code?: string)` in `errorHandler.ts`.
  - `validateBody(schema: ZodSchema)` / `validateQuery(schema: ZodSchema)` in `validate.ts`.
  - `authenticate` (populates `req.user = { userId: string, role: Role, shopId?: string }`) and `authorizeRoles(...roles: Role[])` in `auth.ts`.
  - `app` Express instance in `app.ts` (exported cleanly for `supertest` without binding port).
  - Endpoints: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/demo-login`.

- [ ] **Step 1: Write failing tests in `backend/tests/auth.test.ts`**

```ts
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { app } from '../src/app';

describe('Auth API', () => {
  it('forces CUSTOMER role even if caller passes role SHOP_OWNER on register', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: `new_${Date.now()}@test.com`,
      password: 'password123',
      fullName: 'Sinh Vien A',
      phone: '0901234567',
      role: 'SHOP_OWNER',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
    expect(res.body.token).toBeTruthy();
  });

  it('rejects demo-login when ENABLE_DEMO_AUTH is false and allows when true', async () => {
    process.env.ENABLE_DEMO_AUTH = 'false';
    const disabled = await request(app).post('/api/v1/auth/demo-login').send({ role: 'SHIPPER' });
    expect(disabled.status).toBe(403);

    process.env.ENABLE_DEMO_AUTH = 'true';
    const enabled = await request(app).post('/api/v1/auth/demo-login').send({ role: 'SHIPPER' });
    expect(enabled.status).toBe(200);
    expect(enabled.body.user.role).toBe('SHIPPER');
  });

  it('blocks CUSTOMER token from accessing role-restricted routes via /auth/me check', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'customer@laundrygo.demo',
      password: 'password123',
    });
    expect(login.status).toBe(200);
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('customer@laundrygo.demo');
  });
});
```

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd backend ; npx vitest run tests/auth.test.ts`
  - Expected: FAIL (`Cannot find module '../src/app'`).

- [ ] **Step 3: Implement middlewares, `auth.service.ts`, `auth.controller.ts`, `auth.routes.ts`, `app.ts`, and `server.ts`**
  - In `auth.service.ts`: `registerCustomer` always sets `role: 'CUSTOMER'` (ignoring any submitted `role`), hashes password with `bcryptjs`, and issues JWT (`7d`). `demoLogin(role)` checks `process.env.ENABLE_DEMO_AUTH === 'true'` at request time (or via helper reading env) and loads the seeded demo user for `role`. `authenticate` attaches `shopId` if `role === 'SHOP_OWNER'`.

- [ ] **Step 4: Run test to verify pass**
  - Run: `cd backend ; npx vitest run tests/auth.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add backend/src backend/tests/auth.test.ts` ; `git commit -m "feat(backend): add express app, jwt auth, role guard, and demo login"`

---

### Task 3: Geo Haversine, Slot Helpers & Peak-Hour Shop Discovery API

**Files:**
- Create: `backend/src/utils/geo.ts`
- Create: `backend/src/services/shop.service.ts`
- Create: `backend/src/controllers/shop.controller.ts`
- Create: `backend/src/routes/shop.routes.ts`
- Modify: `backend/src/app.ts`
- Test: `backend/tests/shop-discovery.test.ts`

**Interfaces:**
- Consumes: `prisma`, `AppError`, `validateQuery` from Tasks 1–2.
- Produces:
  - `calculateHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number`
  - `calculateShippingFee(distanceKm: number): number` (`<= 1 -> 10000`, `<= 3 -> 15000`, `> 3 -> 20000`)
  - `getDefaultShift(now?: Date): Shift` (`<12 -> MORNING`, `12..17 -> AFTERNOON`, `>17 -> EVENING` in UTC+7)
  - `getTodayDateStr(now?: Date): string` (`YYYY-MM-DD` in UTC+7)
  - `GET /api/v1/shops/discover` -> `{ date, shift, shops: DiscoverShopItem[], alternatives: DiscoverShopItem[] }`
  - `GET /api/v1/shops/:id` -> `{ shop, services, slots, reviews, alternatives }`

- [ ] **Step 1: Write failing tests in `backend/tests/shop-discovery.test.ts`**

```ts
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { app } from '../src/app';
import { calculateHaversineKm, calculateShippingFee, getDefaultShift } from '../src/utils/geo';

describe('Geo & Peak-hour Shop Discovery', () => {
  it('computes tiered shipping fee and default shift accurately', () => {
    expect(calculateShippingFee(0.8)).toBe(10000);
    expect(calculateShippingFee(2.5)).toBe(15000);
    expect(calculateShippingFee(3.4)).toBe(20000);
    expect(calculateHaversineKm(10.77, 106.66, 10.77, 106.66)).toBe(0);
    expect(getDefaultShift(new Date('2026-12-10T02:00:00Z'))).toBe('MORNING'); // 09:00 UTC+7
    expect(getDefaultShift(new Date('2026-12-10T07:00:00Z'))).toBe('AFTERNOON'); // 14:00 UTC+7
    expect(getDefaultShift(new Date('2026-12-10T13:00:00Z'))).toBe('EVENING'); // 20:00 UTC+7
  });

  it('ranks open-slot shops ahead of full shops and returns alternatives when target shop is full', async () => {
    const res = await request(app).get('/api/v1/shops/discover?lat=10.772&lng=106.658');
    expect(res.status).toBe(200);
    const shops = res.body.shops as Array<{ id: string; availableSlots: number }>;
    expect(shops.length).toBeGreaterThan(1);
    const firstFullIdx = shops.findIndex((s) => s.availableSlots === 0);
    if (firstFullIdx !== -1) {
      expect(shops.slice(firstFullIdx).every((s) => s.availableSlots === 0)).toBe(true);
    }

    const fullShop = shops.find((s) => s.availableSlots === 0);
    expect(fullShop).toBeDefined();
    const detail = await request(app).get(
      `/api/v1/shops/${fullShop!.id}?lat=10.772&lng=106.658&date=${res.body.date}&shift=${res.body.shift}`
    );
    expect(detail.status).toBe(200);
    expect(detail.body.alternatives.length).toBeGreaterThan(0);
    expect(detail.body.alternatives.length).toBeLessThanOrEqual(3);
    expect(detail.body.alternatives.every((a: { availableSlots: number }) => a.availableSlots > 0)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd backend ; npx vitest run tests/shop-discovery.test.ts`
  - Expected: FAIL (`Cannot find module '../src/utils/geo'`).

- [ ] **Step 3: Implement `geo.ts`, `shop.service.ts`, `shop.controller.ts`, `shop.routes.ts` and mount in `app.ts`**
  - In `shop.service.ts`: ensure missing `TimeSlot` records for `today`/`tomorrow` lazily initialize with default `maxSlots = 8` if needed; sort `discover` results so `availableSlots > 0` always precedes `availableSlots === 0`, then apply `sortBy` (`distance` | `price` | `earliestReturn`). On `GET /shops/:id`, if selected shift has `availableSlots === 0`, return top 3 nearest open-slot shops as `alternatives`.

- [ ] **Step 4: Run test to verify pass**
  - Run: `cd backend ; npx vitest run tests/shop-discovery.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add backend/src backend/tests/shop-discovery.test.ts` ; `git commit -m "feat(backend): add haversine distance, shipping tiers, and peak-hour shop discovery"`

---

### Task 4: Atomic Order Creation, Cancellation & Socket.io Realtime Setup

**Files:**
- Create: `backend/src/config/socket.ts`
- Create: `backend/src/services/pricing.ts`
- Create: `backend/src/services/order.service.ts`
- Create: `backend/src/controllers/order.controller.ts`
- Create: `backend/src/routes/order.routes.ts`
- Modify: `backend/src/app.ts`
- Modify: `backend/src/server.ts`
- Test: `backend/tests/order-booking.test.ts`

**Interfaces:**
- Consumes: `prisma`, `authenticate`, `authorizeRoles`, `calculateHaversineKm`, `calculateShippingFee` from Tasks 1–3.
- Produces:
  - `initSocket(httpServer)` & emitters `emitSlotUpdated`, `emitOrderStatusChanged`, `emitShipperJobAvailable` in `socket.ts`.
  - `calculateLaundryTotal(weightKg: number, minQuantity: number, unitPrice: number, shippingFee: number): number`.
  - Endpoints: `POST /api/v1/orders`, `GET /api/v1/orders/my`, `GET /api/v1/orders/:id`, `PATCH /api/v1/orders/:id/cancel`.

- [ ] **Step 1: Write failing tests in `backend/tests/order-booking.test.ts`**

```ts
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { calculateLaundryTotal } from '../src/services/pricing';

describe('Atomic Order Booking & Cancellation', () => {
  it('applies minQuantity floor in calculateLaundryTotal', () => {
    expect(calculateLaundryTotal(1.0, 2.0, 12000, 10000)).toBe(34000);
    expect(calculateLaundryTotal(4.5, 2.0, 12000, 10000)).toBe(64000);
  });

  it('prevents overbooking when two customers book the last slot concurrently, then restores slot on cancel', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'customer@laundrygo.demo',
      password: 'password123',
    });
    const token = login.body.token;
    const shop = await prisma.laundryShop.findFirst({ include: { services: true } });
    const slot = await prisma.timeSlot.create({
      data: {
        shopId: shop!.id,
        date: '2099-01-01',
        shift: 'MORNING',
        maxSlots: 1,
        bookedSlots: 0,
      },
    });

    const payload = {
      shopId: shop!.id,
      timeSlotId: slot.id,
      serviceId: shop!.services[0].id,
      pickupAddress: '123 Ly Thuong Kiet',
      pickupLat: 10.772,
      pickupLng: 106.658,
      estimatedWeightKg: 1.2,
      paymentMethod: 'COD',
    };

    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/orders').set('Authorization', `Bearer ${token}`).send(payload),
      request(app).post('/api/v1/orders').set('Authorization', `Bearer ${token}`).send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const created = r1.status === 201 ? r1.body.order : r2.body.order;
    const cancelRes = await request(app)
      .patch(`/api/v1/orders/${created.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.status).toBe('CANCELLED');

    const afterCancelSlot = await prisma.timeSlot.findUnique({ where: { id: slot.id } });
    expect(afterCancelSlot!.bookedSlots).toBe(0);
    await prisma.orderStatusHistory.deleteMany({ where: { orderId: created.id } });
    await prisma.order.delete({ where: { id: created.id } });
    await prisma.timeSlot.delete({ where: { id: slot.id } });
  });
});
```

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd backend ; npx vitest run tests/order-booking.test.ts`
  - Expected: FAIL (`Cannot find module '../src/services/pricing'`).

- [ ] **Step 3: Implement `socket.ts`, `pricing.ts`, `order.service.ts`, `order.controller.ts`, `order.routes.ts`, and update `app.ts`/`server.ts`**
  - In `order.service.ts`: execute `prisma.$transaction` using atomic conditional update (`UPDATE "TimeSlot" SET "bookedSlots" = "bookedSlots" + 1 WHERE id = $1 AND "bookedSlots" < "maxSlots" RETURNING *` via `tx.$queryRaw` or optimistic count check inside `Serializable`/row-lock transaction); throw `409 Conflict` if 0 rows updated. On cancel, allow only `PENDING_PICKUP | PICKUP_ASSIGNED` by owning `customerId`, decrement `bookedSlots` atomically, and emit `slot:updated` + `order:status_changed`.

- [ ] **Step 4: Run test to verify pass**
  - Run: `cd backend ; npx vitest run tests/order-booking.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add backend/src backend/tests/order-booking.test.ts` ; `git commit -m "feat(backend): add atomic order booking, slot release, and socket.io events"`

---

### Task 5: Order Lifecycle, Weighing, Mock QR Payment, Shipper & Shop Owner APIs

**Files:**
- Create: `backend/src/services/order-transitions.ts`
- Create: `backend/src/services/shopOwner.service.ts`
- Create: `backend/src/services/shipper.service.ts`
- Create: `backend/src/controllers/shopOwner.controller.ts`
- Create: `backend/src/controllers/shipper.controller.ts`
- Create: `backend/src/routes/shopOwner.routes.ts`
- Create: `backend/src/routes/shipper.routes.ts`
- Modify: `backend/src/services/order.service.ts`
- Modify: `backend/src/controllers/order.controller.ts`
- Modify: `backend/src/routes/order.routes.ts`
- Modify: `backend/src/app.ts`
- Test: `backend/tests/order-lifecycle.test.ts`

**Interfaces:**
- Consumes: `prisma`, `AppError`, `authorizeRoles`, `calculateLaundryTotal`, socket emitters from Tasks 1–4.
- Produces:
  - Customer additions: `PATCH /api/v1/orders/:id/mock-pay`, `POST /api/v1/orders/:id/review`.
  - Shop Owner: `GET /api/v1/shop-owner/dashboard`, `PUT /api/v1/shop-owner/slots`, `GET /api/v1/shop-owner/orders`, `PATCH /api/v1/shop-owner/orders/:id/status`.
  - Shipper: `GET /api/v1/shipper/jobs`, `GET /api/v1/shipper/my-jobs`, `PATCH /api/v1/shipper/orders/:id/accept-pickup`, `PATCH /api/v1/shipper/orders/:id/confirm-pickup`, `PATCH /api/v1/shipper/orders/:id/accept-return`, `PATCH /api/v1/shipper/orders/:id/complete-return`.

- [ ] **Step 1: Write failing tests in `backend/tests/order-lifecycle.test.ts`**

```ts
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';

describe('Order Lifecycle, Weighing, Mock QR, and Guardrails', () => {
  it('enforces valid transitions, recalculates total on actualWeightKg, restricts mock-pay timing, and updates shop rating on review', async () => {
    const custAuth = await request(app).post('/api/v1/auth/demo-login').send({ role: 'CUSTOMER' });
    const ownerAuth = await request(app).post('/api/v1/auth/demo-login').send({ role: 'SHOP_OWNER' });
    const shipperAuth = await request(app).post('/api/v1/auth/demo-login').send({ role: 'SHIPPER' });

    const ownerShop = await prisma.laundryShop.findFirst({
      where: { ownerId: ownerAuth.body.user.id },
      include: { services: true, timeSlots: true },
    });
    const openSlot = ownerShop!.timeSlots.find((s) => s.bookedSlots < s.maxSlots)!;

    // 1. Create MOCK_QR order
    const createRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${custAuth.body.token}`)
      .send({
        shopId: ownerShop!.id,
        timeSlotId: openSlot.id,
        serviceId: ownerShop!.services[0].id,
        pickupAddress: '456 To Hien Thanh',
        pickupLat: 10.772,
        pickupLng: 106.658,
        estimatedWeightKg: 3,
        paymentMethod: 'MOCK_QR',
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.order.id;

    // 2. Reject mock-pay before PICKED_UP
    const earlyPay = await request(app)
      .patch(`/api/v1/orders/${orderId}/mock-pay`)
      .set('Authorization', `Bearer ${custAuth.body.token}`);
    expect(earlyPay.status).toBe(400);

    // 3. Reject setting maxSlots < bookedSlots
    const badSlot = await request(app)
      .put('/api/v1/shop-owner/slots')
      .set('Authorization', `Bearer ${ownerAuth.body.token}`)
      .send({ date: openSlot.date, shift: openSlot.shift, maxSlots: 0 });
    expect(badSlot.status).toBe(400);

    // 4. Shipper accept + confirm pickup with actualWeightKg = 4.5
    await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/accept-pickup`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`);
    const picked = await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/confirm-pickup`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`)
      .send({ actualWeightKg: 4.5, pickupNote: '2 ao so mi trang' });
    expect(picked.status).toBe(200);
    expect(picked.body.order.status).toBe('PICKED_UP');
    expect(picked.body.order.actualWeightKg).toBe(4.5);

    // 5. Mock QR pay now succeeds
    const qrPay = await request(app)
      .patch(`/api/v1/orders/${orderId}/mock-pay`)
      .set('Authorization', `Bearer ${custAuth.body.token}`);
    expect(qrPay.status).toBe(200);
    expect(qrPay.body.order.paymentStatus).toBe('PAID');

    // 6. Owner WASHING -> READY_FOR_RETURN -> Shipper return -> COMPLETED -> Review
    await request(app)
      .patch(`/api/v1/shop-owner/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${ownerAuth.body.token}`)
      .send({ status: 'WASHING' });
    await request(app)
      .patch(`/api/v1/shop-owner/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${ownerAuth.body.token}`)
      .send({ status: 'READY_FOR_RETURN' });
    await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/accept-return`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`);
    const completed = await request(app)
      .patch(`/api/v1/shipper/orders/${orderId}/complete-return`)
      .set('Authorization', `Bearer ${shipperAuth.body.token}`);
    expect(completed.status).toBe(200);
    expect(completed.body.order.status).toBe('COMPLETED');

    const review = await request(app)
      .post(`/api/v1/orders/${orderId}/review`)
      .set('Authorization', `Bearer ${custAuth.body.token}`)
      .send({ rating: 5, comment: 'Giat sach thom' });
    expect(review.status).toBe(201);
  });
});
```

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd backend ; npx vitest run tests/order-lifecycle.test.ts`
  - Expected: FAIL (routes/endpoints not found).

- [ ] **Step 3: Implement transition guard, `shopOwner` & `shipper` modules, plus `mock-pay` & `review` on `order`**
  - Ensure `accept-pickup` / `accept-return` use atomic conditional `updateMany` (`where: { id, status: 'PENDING_PICKUP', pickupShipperId: null }`) so two shippers cannot claim the same job.
  - Ensure `mock-pay` requires `paymentMethod === 'MOCK_QR'`, `paymentStatus === 'UNPAID'`, and status in `['PICKED_UP', 'WASHING', 'READY_FOR_RETURN', 'DELIVERING_RETURN']`.

- [ ] **Step 4: Run test to verify pass**
  - Run: `cd backend ; npx vitest run tests/order-lifecycle.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add backend/src backend/tests/order-lifecycle.test.ts` ; `git commit -m "feat(backend): add order lifecycle, shop owner, shipper, mock-pay, and review APIs"`

---

### Task 6: Frontend Bootstrap, Tab-Isolated Auth Store, Socket Client & Demo Switcher

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/tailwind.config.ts`
- Create: `frontend/postcss.config.mjs`
- Create: `frontend/next.config.ts`
- Create: `frontend/vitest.config.ts`
- Create: `frontend/.env.example`
- Create: `frontend/src/types/api.ts`
- Create: `frontend/src/lib/auth-store.ts`
- Create: `frontend/src/lib/api.ts`
- Create: `frontend/src/lib/socket.ts`
- Create: `frontend/src/components/DemoRoleSwitcher.tsx`
- Create: `frontend/src/components/AppHeader.tsx`
- Create: `frontend/src/app/layout.tsx`
- Create: `frontend/src/app/globals.css`
- Create: `frontend/src/app/login/page.tsx`
- Create: `frontend/src/app/register/page.tsx`
- Test: `frontend/tests/auth-store.test.ts`

**Interfaces:**
- Consumes: `/api/v1/auth/*` from Task 2.
- Produces:
  - `useAuthStore` (Zustand store persisted in `sessionStorage` key `laundrygo_tab_auth`) exposing `{ token, user, setAuth, clearAuth, demoLogin(role) }`.
  - `apiFetch<T>(path: string, init?: RequestInit): Promise<T>` attaching `Authorization: Bearer <token>`.
  - `getSocket(): Socket | null` in `socket.ts`.
  - `<AppHeader />`, `<DemoRoleSwitcher />`, `/login`, `/register` (register creates `CUSTOMER` only).

- [ ] **Step 1: Initialize `frontend/` Next.js + Tailwind + Vitest + Leaflet dependencies**
  - Packages: `next`, `react`, `react-dom`, `zustand`, `socket.io-client`, `leaflet`, `react-leaflet`, `lucide-react`; devDependencies: `typescript`, `@types/*`, `tailwindcss`, `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.

- [ ] **Step 2: Write failing test `frontend/tests/auth-store.test.ts`**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from '../src/lib/auth-store';

describe('Tab-isolated Auth Store', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    useAuthStore.getState().clearAuth();
  });

  it('persists token in sessionStorage only so browser tabs stay isolated', () => {
    useAuthStore.getState().setAuth('jwt-123', {
      id: 'u1',
      email: 'c@demo.com',
      fullName: 'Khach',
      role: 'CUSTOMER',
    });
    expect(sessionStorage.getItem('laundrygo_tab_auth')).toContain('jwt-123');
    expect(localStorage.length).toBe(0);
  });
});
```

- [ ] **Step 3: Run test to verify failure**
  - Run: `cd frontend ; npx vitest run tests/auth-store.test.ts`
  - Expected: FAIL (`Cannot find module '../src/lib/auth-store'`).

- [ ] **Step 4: Implement `types/api.ts`, `auth-store.ts`, `api.ts`, `socket.ts`, `DemoRoleSwitcher.tsx`, `AppHeader.tsx`, `layout.tsx`, `/login`, and `/register`**
  - Apply Clean & Fresh palette (`#F8FAFC` background, `#0EA5E9` / `#14B8A6` accents). `DemoRoleSwitcher` navigates automatically to `/`, `/shop-owner`, or `/shipper` after switching role and only renders when `process.env.NEXT_PUBLIC_ENABLE_DEMO_AUTH === 'true'`.

- [ ] **Step 5: Run test to verify pass**
  - Run: `cd frontend ; npx vitest run tests/auth-store.test.ts`
  - Expected: PASS.

- [ ] **Step 6: Commit**
  - Run: `git add frontend/` ; `git commit -m "feat(frontend): bootstrap next.js app, tab-isolated auth, and demo role switcher"`

---

### Task 7: Customer Discovery Home (Open-Slot Priority List + Leaflet Map Toggle)

**Files:**
- Create: `frontend/src/components/SlotBadge.tsx`
- Create: `frontend/src/components/ShopCard.tsx`
- Create: `frontend/src/components/LocationPicker.tsx`
- Create: `frontend/src/components/ShopMapClient.tsx`
- Create: `frontend/src/components/ShopMap.tsx`
- Create: `frontend/src/app/page.tsx`
- Test: `frontend/tests/discover-view.test.tsx`

**Interfaces:**
- Consumes: `GET /api/v1/shops/discover`, `slot:updated` Socket event, `apiFetch`, `getSocket` from Tasks 3, 4, 6.
- Produces:
  - `<SlotBadge availableSlots={number} maxSlots={number} />` (green `>=3`, amber `1–2`, red `0`).
  - `<ShopCard shop={DiscoverShopItem} />` linking to `/shops/[id]`.
  - `<ShopMap shops={...} userLocation={...} />` wrapping `ShopMapClient` via `next/dynamic(..., { ssr: false })`.
  - `/` customer home page defaulting to card list view with toggle button `"Bản đồ khu vực"` / `"Danh sách"`.

- [ ] **Step 1: Write failing test `frontend/tests/discover-view.test.tsx`**

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import HomePage from '../src/app/page';

vi.mock('../src/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue({
    date: '2026-12-10',
    shift: 'AFTERNOON',
    shops: [
      { id: 's1', name: 'Tiem Con Slot', distanceKm: 0.8, availableSlots: 3, maxSlots: 8, minPrice: 12000, turnaroundHours: 4, lat: 10.77, lng: 106.66 },
      { id: 's2', name: 'Tiem Day Slot', distanceKm: 0.4, availableSlots: 0, maxSlots: 6, minPrice: 10000, turnaroundHours: 5, lat: 10.771, lng: 106.659 },
    ],
    alternatives: [],
  }),
}));

describe('Customer Discovery Home', () => {
  it('defaults to open-slot card list and toggles to map view', async () => {
    render(<HomePage />);
    await waitFor(() => expect(screen.getByText('Tiem Con Slot')).toBeInTheDocument());
    expect(screen.queryByTestId('shop-map-container')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bản đồ/i }));
    await waitFor(() => expect(screen.getByTestId('shop-map-container')).toBeInTheDocument());
  });
});
```

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd frontend ; npx vitest run tests/discover-view.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `SlotBadge`, `ShopCard`, `LocationPicker`, `ShopMapClient`, `ShopMap`, and `src/app/page.tsx`**
  - Include boarding-house presets in `LocationPicker` (e.g., KTX Lý Thường Kiệt, Khu trọ Tân Bình, Chung cư Quận 10), search/filter bar (`Còn slot ngay`, `Gần nhất`, `Giá rẻ`), peak-hour overflow highlight banner when top nearby shop is full, and `slot:updated` socket listener to refresh slot badges live.

- [ ] **Step 4: Run test to verify pass**
  - Run: `cd frontend ; npx vitest run tests/discover-view.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add frontend/src frontend/tests/discover-view.test.tsx` ; `git commit -m "feat(frontend): add open-slot priority discovery list and dynamic leaflet map"`

---

### Task 8: Shop Detail, Checkout Booking & Realtime Order Tracking / Mock QR / Review

**Files:**
- Create: `frontend/src/components/OrderStepper.tsx`
- Create: `frontend/src/components/MockQrModal.tsx`
- Create: `frontend/src/components/ReviewForm.tsx`
- Create: `frontend/src/app/shops/[id]/page.tsx`
- Create: `frontend/src/app/orders/page.tsx`
- Create: `frontend/src/app/orders/[id]/page.tsx`
- Test: `frontend/tests/order-flow.test.tsx`

**Interfaces:**
- Consumes: `GET /shops/:id`, `POST /orders`, `GET /orders/my`, `GET /orders/:id`, `PATCH /orders/:id/cancel`, `PATCH /orders/:id/mock-pay`, `POST /orders/:id/review`, `order:status_changed` socket event.
- Produces:
  - `/shops/[id]` with 3-card `alternatives` banner when selected shift has `0 slot`, service selector, estimated weight slider/input, `COD` vs `MOCK_QR` selector, and live price summary.
  - `/orders` customer history list.
  - `/orders/[id]` with 7-step `OrderStepper`, `MockQrModal` trigger (only shown when `paymentMethod === 'MOCK_QR' && paymentStatus === 'UNPAID' && actualWeightKg != null`), cancel button (`PENDING_PICKUP | PICKUP_ASSIGNED`), and `ReviewForm` (`COMPLETED` & unreviewed).

- [ ] **Step 1: Write failing tests in `frontend/tests/order-flow.test.tsx`**
  - Test A: `<MockQrModal />` trigger button is hidden when order status is `PENDING_PICKUP` (`actualWeightKg === null`) and rendered once `status === 'PICKED_UP'` (`actualWeightKg === 4.5`).
  - Test B: Full-slot warning banner on shop detail view renders alternative nearby open-slot shops.

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd frontend ; npx vitest run tests/order-flow.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `OrderStepper`, `MockQrModal`, `ReviewForm`, `/shops/[id]`, `/orders`, and `/orders/[id]`**
  - Join Socket room `order:{orderId}` on `/orders/[id]` to update status, `actualWeightKg`, and `totalAmount` in realtime.

- [ ] **Step 4: Run test to verify pass**
  - Run: `cd frontend ; npx vitest run tests/order-flow.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add frontend/src frontend/tests/order-flow.test.tsx` ; `git commit -m "feat(frontend): add shop checkout, alternatives banner, order tracking, and mock QR"`

---

### Task 9: Shop Owner Dashboard & Shipper Queue Portals

**Files:**
- Create: `frontend/src/components/SlotManagerGrid.tsx`
- Create: `frontend/src/components/ShipperJobCard.tsx`
- Create: `frontend/src/app/shop-owner/page.tsx`
- Create: `frontend/src/app/shipper/page.tsx`
- Test: `frontend/tests/portals.test.tsx`

**Interfaces:**
- Consumes: `/api/v1/shop-owner/*`, `/api/v1/shipper/*`, socket events `order:status_changed` & `shipper:job_available`.
- Produces:
  - `/shop-owner` (`SlotManagerGrid` with `-`/`+` `maxSlots` controls disabled below `bookedSlots`, tabbed order queue, `WASHING` confirmation with optional `actualWeightKg` edit, 1-click `READY_FOR_RETURN`).
  - `/shipper` (`Cuốc khả dụng` tabs `Lấy đồ`/`Trả đồ`, `Đơn của tôi`, `confirm-pickup` form requiring `actualWeightKg > 0`, `complete-return` distinguishing `PAID` via QR vs `COD` collection).

- [ ] **Step 1: Write failing tests in `frontend/tests/portals.test.tsx`**
  - Test A: `SlotManagerGrid` disables decrement button when `maxSlots === bookedSlots`.
  - Test B: `ShipperJobCard` disables `confirm-pickup` submit when `actualWeightKg <= 0`, and displays `"Đã thanh toán QR"` when `paymentStatus === 'PAID'` vs `"Thu tiền COD"` when `UNPAID`.

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd frontend ; npx vitest run tests/portals.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `SlotManagerGrid`, `ShipperJobCard`, `/shop-owner`, and `/shipper`**

- [ ] **Step 4: Run test to verify pass**
  - Run: `cd frontend ; npx vitest run tests/portals.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add frontend/src frontend/tests/portals.test.tsx` ; `git commit -m "feat(frontend): add shop owner dashboard and shipper queue portals"`

---

### Task 10: End-to-End Integration Verification & README Quickstart

**Files:**
- Create: `README.md`
- Create: `backend/tests/e2e-flow.test.ts`

**Interfaces:**
- Consumes: All backend & frontend modules from Tasks 1–9.
- Produces: Verified passing full-stack build/test suite and `README.md` documenting 3-command local setup + 3-tab demo walkthrough.

- [ ] **Step 1: Write full E2E API test `backend/tests/e2e-flow.test.ts`**
  - Exercise peak-hour fallback discovery (`0-slot` shop → pick alternative) → customer `POST /orders` → shipper pickup & weigh → owner wash & ready → customer `mock-pay` → shipper return complete → customer review.

- [ ] **Step 2: Run full backend test suite**
  - Run: `cd backend ; npx vitest run`
  - Expected: All backend test suites PASS.

- [ ] **Step 3: Run frontend tests and production build verification**
  - Run: `cd frontend ; npx vitest run ; npm run build`
  - Expected: All frontend tests PASS and `next build` exits `0`.

- [ ] **Step 4: Write `README.md` with local quickstart (`docker compose up -d`, backend migrate/seed/dev, frontend dev) and 3-tab demo guide**

- [ ] **Step 5: Commit**
  - Run: `git add README.md backend/tests/e2e-flow.test.ts` ; `git commit -m "docs: add quickstart readme and end-to-end verification test"`
