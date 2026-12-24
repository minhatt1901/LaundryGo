# LaundryGo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng hoàn chỉnh web-app LaundryGo (tách biệt `frontend/` và `backend/`) giải quyết bài toán tìm tiệm giặt còn slot giờ cao điểm, đặt ship thu gom/trả đồ 3 vai trò độc lập theo thời gian thực.

**Architecture:** Dự án chia làm 2 thư mục ngang cấp: `frontend/` (Next.js App Router + TypeScript + Tailwind CSS + React Leaflet) sử dụng `sessionStorage` cô lập phiên theo từng tab để demo 3 vai trò song song, và `backend/` (Express + TypeScript + Prisma + PostgreSQL + Socket.io) chia tầng `routes → controllers → services → prisma` với `prisma.$transaction` chống đặt lố slot.

**Tech Stack:** Next.js (App Router, TypeScript), Tailwind CSS, React Leaflet (OpenStreetMap), Zustand, Socket.io-client, Express, TypeScript, Prisma ORM, PostgreSQL, Socket.io, Zod, bcryptjs, jsonwebtoken, Vitest, Supertest, Testing Library.

**Spec:** [docs/design.md](file:///c:/Users/Minh%20Nhat/Desktop/Project/LaundryGo/docs/design.md)

## Global Constraints

- Tách biệt hoàn toàn 2 thư mục ngang cấp `frontend/` và `backend/` trong `LaundryGo/`.
- Chỉ dùng dịch vụ miễn phí/local: PostgreSQL (`docker-compose.yml`), Leaflet + OpenStreetMap (không API key trả phí), tính khoảng cách bằng Haversine ở backend.
- Khung giờ cố định 3 ca/ngày: `MORNING` (`08:00–12:00`), `AFTERNOON` (`13:00–17:00`), `EVENING` (`18:00–21:00`); **không chặn cứng đặt ca theo giờ đồng hồ thực tế** trong v1 để test/demo 24/7.
- Phí ship 2 chiều theo bậc khoảng cách: `<= 1 km` = `10000`đ, `> 1–3 km` = `15000`đ, `> 3 km` = `20000`đ.
- Đăng ký công khai (`POST /api/v1/auth/register`) chỉ tạo role `CUSTOMER`; `SHOP_OWNER` và `SHIPPER` dùng dữ liệu seed + thanh `DemoRoleSwitcher` (bật qua `ENABLE_DEMO_AUTH=true` & `NEXT_PUBLIC_ENABLE_DEMO_AUTH=true`).
- `MOCK_QR` chỉ chọn phương thức lúc checkout và chỉ mở thanh toán sau khi đã có `actualWeightKg` (từ trạng thái `PICKED_UP` trở đi, trước `COMPLETED`/`CANCELLED`); `COD` hoặc đơn `UNPAID` được Shipper xác nhận thu khi `complete-return`.
- Token JWT trên frontend bắt buộc lưu ở `sessionStorage` (tách biệt theo tab) với header `Authorization: Bearer <token>`.

## Review Focus

- **Concurrent slot overbooking:** 2 request `POST /api/v1/orders` gửi song song vào slot cuối cùng (`availableSlots === 1`) → chỉ 1 đơn thành công (`201`), đơn còn lại nhận `409 Conflict`, `bookedSlots <= maxSlots`. *(Test trong Phase 3 — Task 3.3)*
- **Minimum quantity floor & weight recalculation:** Nhập `estimatedWeightKg` hoặc `actualWeightKg` nhỏ hơn `minQuantity` (vd `1.0 < 2.0`) phải luôn tính tiền tối thiểu theo `minQuantity`, và cập nhật lại `totalAmount` khi cân thực tế. *(Test trong Phase 3 — Task 3.3 & 3.4)*
- **Invalid lifecycle transitions & mock-pay timing:** Gọi `mock-pay` khi đơn chưa `PICKED_UP` hoặc dùng `COD`, hủy đơn khi đã `PICKED_UP`, hoặc Chủ tiệm/Shipper thao tác đơn không thuộc quyền → trả `400`/`403`/`409`. *(Test trong Phase 3 — Task 3.4)*
- **Registration privilege escalation & disabled demo login:** Gửi `role: "SHOP_OWNER"` tới `POST /api/v1/auth/register` vẫn bị ép thành `CUSTOMER`, và `POST /api/v1/auth/demo-login` trả `403` khi `ENABLE_DEMO_AUTH !== "true"`. *(Test trong Phase 3 — Task 3.1)*
- **Tab isolation & SSR-safe Leaflet map:** Mở nhiều tab không ghi đè auth của nhau (`sessionStorage`), trang chủ mặc định render danh sách thẻ ưu tiên còn slot và bật bản đồ động (`ssr: false`) không gây lỗi SSR `window is not defined`. *(Test trong Phase 1 — Task 1.2 & Phase 2 — Task 2.1)*

---

## File Structure Overview

- **Root:** `docker-compose.yml`, `.gitignore`, `README.md`
- **Frontend (`frontend/`):**
  - `src/types/api.ts` (DTO & enum contracts dùng chung với Backend)
  - `src/lib/{auth-store,api,socket}.ts`
  - `src/components/{AppHeader,DemoRoleSwitcher,SlotBadge,ShopCard,LocationPicker,ShopMapClient,ShopMap,OrderStepper,MockQrModal,ReviewForm,SlotManagerGrid,ShipperJobCard}.tsx`
  - `src/app/{layout,globals.css,page,login/page,register/page,shops/[id]/page,orders/page,orders/[id]/page,shop-owner/page,shipper/page}.tsx`
  - `tests/{auth-store,discover-view,order-flow,portals}.test.tsx`
- **Backend (`backend/`):**
  - `prisma/{schema.prisma,seed.ts}`
  - `src/config/{env,prisma,socket}.ts`
  - `src/utils/geo.ts`
  - `src/middlewares/{errorHandler,validate,auth}.ts`
  - `src/services/{pricing,order-transitions,auth.service,shop.service,order.service,shopOwner.service,shipper.service}.ts`
  - `src/controllers/{auth,shop,order,shopOwner,shipper}.controller.ts`
  - `src/routes/{auth,shop,order,shopOwner,shipper}.routes.ts`
  - `src/{app,server}.ts`
  - `tests/{seed-smoke,auth,shop-discovery,order-booking,order-lifecycle,e2e-flow}.test.ts`

---

## Phase 1: Khởi tạo khung dự án

### Task 1.1: Khởi tạo cấu trúc repo, Docker PostgreSQL & Skeleton `backend/` + `frontend/`

**Files:**
- Create: `docker-compose.yml`
- Create: `.gitignore`
- Create: `backend/package.json`, `backend/tsconfig.json`, `backend/vitest.config.ts`, `backend/.env.example`
- Create: `backend/src/config/env.ts`
- Create: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/tailwind.config.ts`, `frontend/postcss.config.mjs`, `frontend/next.config.ts`, `frontend/vitest.config.ts`, `frontend/.env.example`
- Create: `frontend/src/types/api.ts`
- Test: `backend/tests/env-smoke.test.ts`

**Interfaces:**
- Produces:
  - `docker-compose.yml` chạy PostgreSQL 16 (`laundrygo`, port `5432`, user/pass `postgres/postgres`).
  - `env` object (`PORT`, `DATABASE_URL`, `JWT_SECRET`, `ENABLE_DEMO_AUTH`, `FRONTEND_URL`) tại `backend/src/config/env.ts`.
  - Toàn bộ TypeScript contracts (`Role`, `Shift`, `OrderStatus`, `PaymentMethod`, `PaymentStatus`, `DiscoverShopItem`, `OrderDto`, `ShopDetailDto`, `SocketEvents`) tại `frontend/src/types/api.ts`.

- [ ] **Step 1: Tạo `docker-compose.yml` và `.gitignore` ở thư mục gốc `LaundryGo/`**
  - Khai báo service `postgres:16-alpine` (`laundrygo_db`, port `5432:5432`, database `laundrygo`) và volume `pgdata`.
- [ ] **Step 2: Khởi tạo `backend/` (Express + TypeScript + Prisma + Vitest)**
  - Cài dependencies (`express`, `cors`, `dotenv`, `zod`, `bcryptjs`, `jsonwebtoken`, `socket.io`, `@prisma/client`) và devDependencies (`typescript`, `tsx`, `prisma`, `vitest`, `supertest`, `@types/*`).
  - Tạo `backend/src/config/env.ts` parse biến môi trường với giá trị mặc định an toàn cho local dev.
- [ ] **Step 3: Khởi tạo `frontend/` (Next.js App Router + Tailwind CSS + Leaflet + Vitest)**
  - Cài dependencies (`next`, `react`, `react-dom`, `zustand`, `socket.io-client`, `leaflet`, `react-leaflet`, `lucide-react`) và devDependencies (`typescript`, `tailwindcss`, `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@types/*`).
  - Tạo `frontend/src/types/api.ts` định nghĩa chuẩn DTO khớp 100% với `docs/design.md`.
- [ ] **Step 4: Viết và chạy smoke test kiểm tra cấu hình `backend/tests/env-smoke.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { getEnv } from '../src/config/env';

describe('Backend env config', () => {
  it('loads default port and demo auth flag safely', () => {
    const cfg = getEnv();
    expect(cfg.PORT).toBeTypeOf('number');
    expect(cfg.DATABASE_URL).toContain('postgresql://');
  });
});
```

- [ ] **Step 5: Chạy Docker DB & kiểm tra test + TypeScript check**
  - Run: `docker compose up -d ; cd backend ; npx vitest run tests/env-smoke.test.ts ; npx tsc --noEmit`
  - Expected: PASS và exit code `0`.
- [ ] **Step 6: Commit**
  - Run: `git add docker-compose.yml .gitignore backend/ frontend/` ; `git commit -m "chore: bootstrap LaundryGo monorepo, docker postgres, and shared types"`

---

### Task 1.2: Thiết lập Auth Store cô lập theo tab, API Client, Socket Client & Layout chung

**Files:**
- Create: `frontend/src/lib/auth-store.ts`
- Create: `frontend/src/lib/api.ts`
- Create: `frontend/src/lib/socket.ts`
- Create: `frontend/src/components/DemoRoleSwitcher.tsx`
- Create: `frontend/src/components/AppHeader.tsx`
- Create: `frontend/src/app/globals.css`
- Create: `frontend/src/app/layout.tsx`
- Test: `frontend/tests/auth-store.test.ts`

**Interfaces:**
- Consumes: `UserDto`, `Role` từ `frontend/src/types/api.ts`.
- Produces:
  - `useAuthStore` (Zustand `persist` với `storage: createJSONStorage(() => sessionStorage)`, key `'laundrygo_tab_auth'`) gồm `{ token, user, setAuth, clearAuth, demoLogin }`.
  - `apiFetch<T>(path: string, init?: RequestInit): Promise<T>` tự gắn `Authorization: Bearer <token>`.
  - `getSocket(): Socket | null` tại `frontend/src/lib/socket.ts`.
  - `<AppHeader />` và `<DemoRoleSwitcher />` (chỉ render khi `NEXT_PUBLIC_ENABLE_DEMO_AUTH === 'true'`).

- [ ] **Step 1: Viết failing test `frontend/tests/auth-store.test.ts`**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from '../src/lib/auth-store';

describe('Tab-isolated Auth Store', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    useAuthStore.getState().clearAuth();
  });

  it('persists JWT in sessionStorage only so 3 demo tabs do not overwrite each other', () => {
    useAuthStore.getState().setAuth('jwt-tab-1', {
      id: 'u1',
      email: 'customer@laundrygo.demo',
      fullName: 'Sinh Vien A',
      phone: '0901000001',
      role: 'CUSTOMER',
    });
    expect(sessionStorage.getItem('laundrygo_tab_auth')).toContain('jwt-tab-1');
    expect(localStorage.length).toBe(0);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail trước khi code**
  - Run: `cd frontend ; npx vitest run tests/auth-store.test.ts`
  - Expected: FAIL (`Cannot find module '../src/lib/auth-store'`).
- [ ] **Step 3: Implement `auth-store.ts`, `api.ts`, `socket.ts`, `DemoRoleSwitcher.tsx`, `AppHeader.tsx`, `globals.css`, `layout.tsx`**
  - Áp dụng bảng màu Clean & Fresh (`#F8FAFC` nền, `#FFFFFF` card, `#0EA5E9` / `#14B8A6` điểm nhấn). `DemoRoleSwitcher` gọi `POST /api/v1/auth/demo-login` và tự điều hướng sang `/`, `/shop-owner`, hoặc `/shipper`.
- [ ] **Step 4: Chạy lại test để xác nhận pass**
  - Run: `cd frontend ; npx vitest run tests/auth-store.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - Run: `git add frontend/src frontend/tests/auth-store.test.ts` ; `git commit -m "feat(frontend): add tab-isolated auth store, api/socket clients, and app shell"`

---

## Phase 2: Giao diện chính

### Task 2.1: Trang chủ Khách hàng — Danh sách tiệm ưu tiên còn slot & Bản đồ Leaflet

**Files:**
- Create: `frontend/src/components/SlotBadge.tsx`
- Create: `frontend/src/components/ShopCard.tsx`
- Create: `frontend/src/components/LocationPicker.tsx`
- Create: `frontend/src/components/ShopMapClient.tsx`
- Create: `frontend/src/components/ShopMap.tsx`
- Create: `frontend/src/app/page.tsx`
- Test: `frontend/tests/discover-view.test.tsx`

**Interfaces:**
- Consumes: `DiscoverShopItem`, `apiFetch`, `getSocket` từ Task 1.1–1.2.
- Produces:
  - `<SlotBadge availableSlots={number} maxSlots={number} />` (xanh lá `>= 3`, vàng cam `1–2`, đỏ `0`).
  - `<ShopCard shop={DiscoverShopItem} />` có badge slot, khoảng cách, giá thấp nhất, thời gian trả dự kiến và link tới `/shops/[id]`.
  - `<ShopMap />` bọc `ShopMapClient` qua `next/dynamic(..., { ssr: false })`.
  - Trang chủ `/` mặc định hiển thị **Danh sách thẻ tiệm ưu tiên còn slot** kèm nút chuyển sang **Bản đồ khu vực** và banner gợi ý khi tiệm gần nhất bị đầy slot.

- [ ] **Step 1: Viết failing test `frontend/tests/discover-view.test.tsx`**

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import HomePage from '../src/app/page';

vi.mock('../src/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue({
    date: '2026-12-24',
    shift: 'AFTERNOON',
    shops: [
      { id: 's1', name: 'Tiem Giat Co Ba', distanceKm: 0.8, availableSlots: 4, maxSlots: 8, minPrice: 12000, turnaroundHours: 4, lat: 10.77, lng: 106.66, ratingAvg: 4.8 },
      { id: 's2', name: 'Tiem Gan KTX (Full)', distanceKm: 0.4, availableSlots: 0, maxSlots: 6, minPrice: 10000, turnaroundHours: 5, lat: 10.771, lng: 106.659, ratingAvg: 4.6 },
    ],
    alternatives: [],
  }),
}));

describe('Customer Discovery Home', () => {
  it('defaults to card list view prioritizing open slots and toggles to Leaflet map view', async () => {
    render(<HomePage />);
    await waitFor(() => expect(screen.getByText('Tiem Giat Co Ba')).toBeInTheDocument());
    expect(screen.queryByTestId('shop-map-container')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bản đồ/i }));
    await waitFor(() => expect(screen.getByTestId('shop-map-container')).toBeInTheDocument());
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**
  - Run: `cd frontend ; npx vitest run tests/discover-view.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement `SlotBadge`, `ShopCard`, `LocationPicker`, `ShopMapClient`, `ShopMap`, và `src/app/page.tsx`**
  - Tích hợp sẵn danh sách cụm nhà trọ mẫu trong `LocationPicker`, thanh tìm kiếm + bộ lọc (`Còn slot ngay`, `Gần nhất`, `Giá rẻ`), nút chọn ngày/ca, và lắng nghe socket `slot:updated` để cập nhật badge realtime.
- [ ] **Step 4: Chạy test để xác nhận pass**
  - Run: `cd frontend ; npx vitest run tests/discover-view.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - Run: `git add frontend/src frontend/tests/discover-view.test.tsx` ; `git commit -m "feat(frontend): implement customer discovery list, slot badges, and leaflet map"`

---

### Task 2.2: Màn hình Chi tiết tiệm, Đặt đơn, Theo dõi đơn realtime, Mock QR & Auth Pages

**Files:**
- Create: `frontend/src/components/OrderStepper.tsx`
- Create: `frontend/src/components/MockQrModal.tsx`
- Create: `frontend/src/components/ReviewForm.tsx`
- Create: `frontend/src/app/login/page.tsx`
- Create: `frontend/src/app/register/page.tsx`
- Create: `frontend/src/app/shops/[id]/page.tsx`
- Create: `frontend/src/app/orders/page.tsx`
- Create: `frontend/src/app/orders/[id]/page.tsx`
- Test: `frontend/tests/order-flow.test.tsx`

**Interfaces:**
- Consumes: `ShopDetailDto`, `OrderDto`, `apiFetch`, `useAuthStore`, `getSocket`.
- Produces:
  - `/login`, `/register` (form đăng ký Khách hàng).
  - `/shops/[id]`: Chọn ca (hiển thị banner tối đa 3 tiệm thay thế `alternatives` nếu ca đang chọn có `availableSlots === 0`), chọn dịch vụ, nhập `estimatedWeightKg`, chọn `COD` hoặc `MOCK_QR` (chưa mở modal thanh toán khi đặt đơn), bảng dự toán tiền có sàn `minQuantity`.
  - `/orders` và `/orders/[id]`: Thanh tiến độ 7 bước (`OrderStepper`), chỉ hiển thị nút mở `MockQrModal` khi `paymentMethod === 'MOCK_QR' && paymentStatus === 'UNPAID' && actualWeightKg != null && !['COMPLETED','CANCELLED'].includes(status)`, nút hủy đơn khi `PENDING_PICKUP | PICKUP_ASSIGNED`, và `ReviewForm` khi `COMPLETED`.

- [ ] **Step 1: Viết failing test `frontend/tests/order-flow.test.tsx`**
  - Kiểm tra nút mở `MockQrModal` bị ẩn ở trạng thái `PENDING_PICKUP` (`actualWeightKg: null`) và xuất hiện khi trạng thái sang `PICKED_UP` (`actualWeightKg: 4.5`).
  - Kiểm tra banner gợi ý tiệm thay thế (`alternatives`) hiển thị khi tiệm đang xem hết slot (`availableSlots === 0`).
- [ ] **Step 2: Chạy test để xác nhận fail**
  - Run: `cd frontend ; npx vitest run tests/order-flow.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement `OrderStepper`, `MockQrModal`, `ReviewForm`, `/login`, `/register`, `/shops/[id]`, `/orders`, `/orders/[id]`**
- [ ] **Step 4: Chạy test để xác nhận pass**
  - Run: `cd frontend ; npx vitest run tests/order-flow.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - Run: `git add frontend/src frontend/tests/order-flow.test.tsx` ; `git commit -m "feat(frontend): add customer auth, shop booking, realtime tracking, and mock QR modal"`

---

### Task 2.3: Cổng Chủ tiệm (`/shop-owner`) & Cổng Shipper (`/shipper`)

**Files:**
- Create: `frontend/src/components/SlotManagerGrid.tsx`
- Create: `frontend/src/components/ShipperJobCard.tsx`
- Create: `frontend/src/app/shop-owner/page.tsx`
- Create: `frontend/src/app/shipper/page.tsx`
- Test: `frontend/tests/portals.test.tsx`

**Interfaces:**
- Consumes: `OrderDto`, `TimeSlotDto`, `apiFetch`, `useAuthStore`, `getSocket`.
- Produces:
  - `/shop-owner`: `SlotManagerGrid` chỉnh `maxSlots` cho 3 ca hôm nay/ngày mai bằng nút `-`/`+` (khóa nút `-` khi `maxSlots <= bookedSlots`), danh sách đơn theo tab (`Chờ lấy`, `Đang tại tiệm`, `Chờ ship trả`, `Hoàn tất`), nút xác nhận `WASHING` (kèm ô chỉnh `actualWeightKg`) và nút 1 chạm `READY_FOR_RETURN`.
  - `/shipper`: 2 tab **Cuốc khả dụng** (`Lấy đồ` / `Trả đồ`) và **Đơn của tôi**, form nhập `actualWeightKg` + ghi chú khi `confirm-pickup`, nút `complete-return` hiển thị rõ trạng thái thu tiền (`Đã thanh toán QR` vs `Thu tiền mặt COD`).

- [ ] **Step 1: Viết failing test `frontend/tests/portals.test.tsx`**
  - Kiểm tra `SlotManagerGrid` disable nút giảm slot khi `maxSlots === bookedSlots`.
  - Kiểm tra `ShipperJobCard` chặn submit `confirm-pickup` nếu `actualWeightKg <= 0` và hiển thị đúng nhãn `Đã thanh toán QR` vs `Thu tiền mặt COD`.
- [ ] **Step 2: Chạy test để xác nhận fail**
  - Run: `cd frontend ; npx vitest run tests/portals.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement `SlotManagerGrid`, `ShipperJobCard`, `/shop-owner`, `/shipper`**
- [ ] **Step 4: Chạy test để xác nhận pass**
  - Run: `cd frontend ; npx vitest run tests/portals.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - Run: `git add frontend/src frontend/tests/portals.test.tsx` ; `git commit -m "feat(frontend): add shop owner dashboard and shipper mobile-first portals"`

---

## Phase 3: Dữ liệu / API

### Task 3.1: Prisma Schema, Seed kịch bản giờ cao điểm & Auth API (`register`, `login`, `me`, `demo-login`)

**Files:**
- Create: `backend/prisma/schema.prisma`
- Create: `backend/prisma/seed.ts`
- Create: `backend/src/config/prisma.ts`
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
- Consumes: `env` từ Task 1.1.
- Produces:
  - Toàn bộ model Prisma (`User`, `LaundryShop`, `ShopService`, `TimeSlot`, `Order`, `OrderStatusHistory`, `Review`) + seed 3 role demo, 6 tiệm giặt (tiệm gần nhất có `availableSlots === 0` ở ca hiện tại).
  - Middlewares `AppError`, `validateBody`, `validateQuery`, `authenticate`, `authorizeRoles`.
  - Endpoints: `POST /api/v1/auth/register` (ép cứng `role = 'CUSTOMER'`), `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/demo-login` (trả `403` nếu `ENABLE_DEMO_AUTH !== 'true'`).

- [ ] **Step 1: Viết `backend/prisma/schema.prisma`, `backend/prisma/seed.ts`, và `backend/src/config/prisma.ts`**
  - Đảm bảo `@@unique([shopId, date, shift])` trên `TimeSlot`, `orderId @unique` trên `Review`, `ownerId @unique` trên `LaundryShop`.
- [ ] **Step 2: Chạy migrate & seed dữ liệu PostgreSQL**
  - Run: `cd backend ; npx prisma migrate dev --name init ; npx prisma db seed`
  - Expected: Migration và seed hoàn tất không lỗi.
- [ ] **Step 3: Viết failing tests `backend/tests/auth.test.ts`**

```ts
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { app } from '../src/app';

describe('Auth API & Role Guardrails', () => {
  it('forces CUSTOMER role even when register payload requests SHOP_OWNER', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: `sv_${Date.now()}@test.com`,
      password: 'password123',
      fullName: 'Sinh Vien Moi',
      phone: '0901234567',
      role: 'SHOP_OWNER',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
  });

  it('returns 403 for demo-login when ENABLE_DEMO_AUTH is false', async () => {
    process.env.ENABLE_DEMO_AUTH = 'false';
    const res = await request(app).post('/api/v1/auth/demo-login').send({ role: 'SHIPPER' });
    expect(res.status).toBe(403);
  });
});
```

- [ ] **Step 4: Chạy test để xác nhận fail**
  - Run: `cd backend ; npx vitest run tests/auth.test.ts`
  - Expected: FAIL (`Cannot find module '../src/app'`).
- [ ] **Step 5: Implement middlewares, `auth.service.ts`, `auth.controller.ts`, `auth.routes.ts`, `app.ts`, `server.ts`**
- [ ] **Step 6: Chạy test để xác nhận pass**
  - Run: `cd backend ; npx vitest run tests/auth.test.ts`
  - Expected: PASS.
- [ ] **Step 7: Commit**
  - Run: `git add backend/prisma backend/src backend/tests/auth.test.ts` ; `git commit -m "feat(backend): add prisma schema, peak-hour seed, and jwt auth endpoints"`

---

### Task 3.2: Geo Haversine, Phí ship theo bậc & API Khám phá tiệm giờ cao điểm

**Files:**
- Create: `backend/src/utils/geo.ts`
- Create: `backend/src/services/shop.service.ts`
- Create: `backend/src/controllers/shop.controller.ts`
- Create: `backend/src/routes/shop.routes.ts`
- Modify: `backend/src/app.ts`
- Test: `backend/tests/shop-discovery.test.ts`

**Interfaces:**
- Consumes: `prisma`, `AppError`, `validateQuery` từ Task 3.1.
- Produces:
  - `calculateHaversineKm(lat1, lng1, lat2, lng2): number`, `calculateShippingFee(distanceKm): number`, `getDefaultShift(now?): Shift`, `getTodayDateStr(now?): string`.
  - `GET /api/v1/shops/discover` (mặc định đẩy `availableSlots > 0` lên đầu; mở rộng bán kính từ `5 km` lên `10 km` nếu thiếu kết quả).
  - `GET /api/v1/shops/:id` (trả thêm `alternatives` tối đa 3 tiệm còn slot gần nhất nếu ca đang xem bị `0 slot`).

- [ ] **Step 1: Viết failing test `backend/tests/shop-discovery.test.ts`**
  - Test Haversine, bậc phí ship (`0.8km -> 10000`, `2.5km -> 15000`, `3.4km -> 20000`), `getDefaultShift` (UTC+7), `discover` luôn xếp tiệm còn slot lên trước tiệm đầy slot, và `GET /shops/:id` trả `alternatives` (<= 3 tiệm đều `availableSlots > 0`) khi tiệm đang full.
- [ ] **Step 2: Chạy test để xác nhận fail**
  - Run: `cd backend ; npx vitest run tests/shop-discovery.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: Implement `geo.ts`, `shop.service.ts`, `shop.controller.ts`, `shop.routes.ts` và gắn vào `app.ts`**
- [ ] **Step 4: Chạy test để xác nhận pass**
  - Run: `cd backend ; npx vitest run tests/shop-discovery.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - Run: `git add backend/src backend/tests/shop-discovery.test.ts` ; `git commit -m "feat(backend): add haversine distance, shipping tiers, and smart slot discovery api"`

---

### Task 3.3: Đặt đơn nguyên tử (Anti-overbooking), Hủy đơn & Socket.io Realtime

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
- Consumes: `prisma`, `authenticate`, `calculateHaversineKm`, `calculateShippingFee` từ Task 3.1–3.2.
- Produces:
  - `initSocket(httpServer)` và các hàm phát sự kiện `emitSlotUpdated`, `emitOrderStatusChanged`, `emitShipperJobAvailable`.
  - `calculateLaundryTotal(weightKg, minQuantity, unitPrice, shippingFee): number`.
  - `POST /api/v1/orders`, `GET /api/v1/orders/my`, `GET /api/v1/orders/:id`, `PATCH /api/v1/orders/:id/cancel`.

- [ ] **Step 1: Viết failing test `backend/tests/order-booking.test.ts`**
  - Test `calculateLaundryTotal` áp dụng sàn `minQuantity` (vd `1.0 kg` với `minQuantity = 2.0` tính theo `2.0`).
  - Test `Promise.all` 2 request `POST /api/v1/orders` đồng thời vào slot cuối (`maxSlots = 1, bookedSlots = 0`) → kết quả đúng `[201, 409]`, sau đó `PATCH /orders/:id/cancel` hoàn `bookedSlots` về `0`.
- [ ] **Step 2: Chạy test để xác nhận fail**
  - Run: `cd backend ; npx vitest run tests/order-booking.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: Implement `socket.ts`, `pricing.ts`, `order.service.ts`, `order.controller.ts`, `order.routes.ts`, cập nhật `app.ts` và `server.ts`**
  - Dùng atomic SQL conditional update trong `prisma.$transaction` (`WHERE id = $1 AND "bookedSlots" < "maxSlots"`) để đảm bảo không bao giờ đặt lố slot.
- [ ] **Step 4: Chạy test để xác nhận pass**
  - Run: `cd backend ; npx vitest run tests/order-booking.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - Run: `git add backend/src backend/tests/order-booking.test.ts` ; `git commit -m "feat(backend): add atomic order booking, slot rollback on cancel, and socket.io"`

---

### Task 3.4: Vòng đời đơn hàng đầy đủ — Chủ tiệm, Shipper, Mock QR & Đánh giá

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
- Consumes: `prisma`, `AppError`, `authorizeRoles`, `calculateLaundryTotal`, socket emitters từ Task 3.1–3.3.
- Produces:
  - Customer: `PATCH /api/v1/orders/:id/mock-pay`, `POST /api/v1/orders/:id/review`.
  - Shop Owner (`SHOP_OWNER`): `GET /api/v1/shop-owner/dashboard`, `PUT /api/v1/shop-owner/slots`, `GET /api/v1/shop-owner/orders`, `PATCH /api/v1/shop-owner/orders/:id/status`.
  - Shipper (`SHIPPER`): `GET /api/v1/shipper/jobs`, `GET /api/v1/shipper/my-jobs`, `PATCH /api/v1/shipper/orders/:id/accept-pickup`, `PATCH /api/v1/shipper/orders/:id/confirm-pickup`, `PATCH /api/v1/shipper/orders/:id/accept-return`, `PATCH /api/v1/shipper/orders/:id/complete-return`.

- [ ] **Step 1: Viết failing test `backend/tests/order-lifecycle.test.ts`**
  - Kiểm tra: (1) `mock-pay` bị chặn `400` khi đơn chưa `PICKED_UP`; (2) `PUT /shop-owner/slots` bị chặn `400` nếu `maxSlots < bookedSlots`; (3) `confirm-pickup` cập nhật `actualWeightKg` và tính lại `totalAmount`; (4) `mock-pay` thành công sau `PICKED_UP`; (5) hoàn tất chu trình tới `COMPLETED` và `POST /review` cập nhật `ratingAvg`/`ratingCount` của tiệm.
- [ ] **Step 2: Chạy test để xác nhận fail**
  - Run: `cd backend ; npx vitest run tests/order-lifecycle.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: Implement `order-transitions.ts`, `shopOwner` & `shipper` services/controllers/routes, và bổ sung `mock-pay` + `review`**
  - Dùng `updateMany` có điều kiện (`pickupShipperId: null` / `returnShipperId: null`) để chống 2 shipper nhận trùng 1 cuốc.
- [ ] **Step 4: Chạy test để xác nhận pass**
  - Run: `cd backend ; npx vitest run tests/order-lifecycle.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - Run: `git add backend/src backend/tests/order-lifecycle.test.ts` ; `git commit -m "feat(backend): add full order lifecycle, shop owner, shipper, mock-pay, and review apis"`

---

## Phase 4: Kiểm thử & polish

### Task 4.1: Kiểm thử E2E xuyên suốt 3 vai trò & Xác minh Full Build

**Files:**
- Create: `backend/tests/e2e-flow.test.ts`
- Modify: `frontend/src/app/page.tsx`, `frontend/src/app/orders/[id]/page.tsx`, `frontend/src/app/shop-owner/page.tsx`, `frontend/src/app/shipper/page.tsx` (bổ sung loading skeleton, empty state tiếng Việt, thông báo toast/lỗi thân thiện nếu còn thiếu)

**Interfaces:**
- Consumes: Toàn bộ API `backend/` và UI `frontend/` từ Phase 1–3.
- Produces: Bộ test tích hợp E2E kiểm chứng kịch bản giờ cao điểm → chuyển tiệm còn slot → giao nhận 3 vai trò → thanh toán → đánh giá, cùng UI polish sạch sẽ.

- [ ] **Step 1: Viết test E2E `backend/tests/e2e-flow.test.ts`**
  - Chạy trọn kịch bản: Khách tìm tiệm giờ cao điểm → thấy tiệm gần nhất hết slot → xem `alternatives` → đặt đơn tiệm thay thế (`MOCK_QR`) → Shipper nhận cuốc & cân thực tế → Khách thanh toán QR giả lập → Chủ tiệm giặt & báo xong → Shipper trả đồ → Khách đánh giá 5 sao.
- [ ] **Step 2: Chạy toàn bộ unit + integration + E2E tests trên cả `backend/` và `frontend/`**
  - Run: `cd backend ; npx vitest run` ; `cd ../frontend ; npx vitest run`
  - Expected: 100% test suite PASS.
- [ ] **Step 3: Polish giao diện & kiểm tra `next build` + `tsc --noEmit`**
  - Đảm bảo mọi màn hình có loading state, empty state rõ ràng (vd: chưa có đơn, hết tiệm quanh khu vực), mobile responsive không tràn ngang (`375px`), và `next build` thành công.
  - Run: `cd backend ; npx tsc --noEmit` ; `cd ../frontend ; npm run build`
  - Expected: Exit code `0`, không lỗi TypeScript hay SSR build.
- [ ] **Step 4: Commit**
  - Run: `git add backend/ frontend/` ; `git commit -m "test: add 3-role e2e flow test and polish frontend loading/empty states"`

---

### Task 4.2: Tài liệu hướng dẫn chạy local (`README.md`) & Checklist nghiệm thu Demo 3 tab

**Files:**
- Create: `README.md`

**Interfaces:**
- Produces: `README.md` mô tả kiến trúc 2 thư mục, hướng dẫn khởi chạy 3 bước (`docker compose up -d`, `backend`, `frontend`), danh sách tài khoản demo, và kịch bản demo 3 tab trình duyệt song song.

- [ ] **Step 1: Viết `README.md` tại thư mục gốc `LaundryGo/`**
  - Ghi rõ lệnh cài đặt môi trường `.env` từ `.env.example`, lệnh migrate + seed, và từng bước mở 3 tab (`Khách` — `Shipper` — `Chủ tiệm`) để trình diễn realtime Socket.io.
- [ ] **Step 2: Chạy rà soát lần cuối toàn bộ suite sau chỉnh sửa cuối**
  - Run: `cd backend ; npx vitest run` ; `cd ../frontend ; npx vitest run ; npm run build`
  - Expected: Tất cả PASS, build sạch.
- [ ] **Step 3: Commit**
  - Run: `git add README.md` ; `git commit -m "docs: add quickstart guide and 3-tab demo walkthrough"`
