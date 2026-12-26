# LaundryGo

> **Web-app kết nối tiệm giặt ủi khu vực với người thuê trọ** — giải quyết bài toán quá tải giờ cao điểm bằng cách ưu tiên hiển thị tiệm còn trống slot, gợi ý tiệm thay thế lân cận và tích hợp đặt ship thu gom/trả đồ 2 chiều theo thời gian thực.

---

## 1. Tổng quan & Bài toán

Vào giờ cao điểm (cuối tuần, buổi tối, ngày mưa), sinh viên, công nhân và dân văn phòng thuê trọ thường gặp cảnh tiệm giặt quen kín chỗ mà không biết tiệm nào quanh khu trọ còn nhận đơn.

**LaundryGo** giải quyết trực tiếp nhu cầu này qua 3 vai trò độc lập trên cùng một nền tảng:
- **Khách hàng (`CUSTOMER`):** Tìm tiệm còn slot gần nhất (mặc định danh sách thẻ ưu tiên còn chỗ, có thể bật bản đồ khu vực), nhận gợi ý tối đa 3 tiệm thay thế khi tiệm đang xem kín slot, đặt giặt & ship, theo dõi tiến độ realtime, thanh toán `COD` hoặc `MOCK_QR` sau khi chốt cân nặng thực tế, và đánh giá tiệm.
- **Chủ tiệm (`SHOP_OWNER`):** Quản lý hạn mức `maxSlots` cho 3 ca/ngày (`MORNING` 08:00–12:00, `AFTERNOON` 13:00–17:00, `EVENING` 18:00–21:00), tiếp nhận đơn, cập nhật cân nặng thực tế khi nhận đồ vào giặt và báo hoàn tất.
- **Shipper (`SHIPPER`):** Nhận cuốc lấy đồ/trả đồ từ hàng đợi khả dụng, nhập cân nặng thực tế khi lấy đồ tại trọ, giao trả tận phòng và xác nhận thu tiền (với đơn chưa thanh toán QR).

---

## 2. Tính năng nổi bật

- **Smart Slot Discovery:** Tự động xếp các tiệm còn slot lên đầu danh sách theo khoảng cách Haversine; tự động đề xuất tiệm thay thế gần nhất khi tiệm mục tiêu hết chỗ (`0 slot`).
- **Chống đặt lố slot (Anti-overbooking):** Cập nhật trừ/hoàn slot nguyên tử bằng `prisma.$transaction` tại PostgreSQL.
- **Cập nhật realtime:** Sử dụng Socket.io đồng bộ tức thì số lượng slot, trạng thái đơn hàng và cuốc ship mới giữa 3 tab trình duyệt.
- **Demo đa vai trò tiện lợi:** Lưu JWT theo từng tab bằng `sessionStorage` kèm thanh **Demo Role Switcher**, cho phép mở 3 tab (`Khách` — `Shipper` — `Chủ tiệm`) trên cùng một trình duyệt mà không bị ghi đè phiên đăng nhập.
- **Minh bạch cân nặng & giá:** Hỗ trợ ước lượng kg khi đặt đơn (có sàn `minQuantity`), cập nhật lại tổng tiền thực tế khi lấy đồ/nhận đồ, phí ship 2 chiều theo bậc khoảng cách (`≤ 1 km`: 10.000đ; `1–3 km`: 15.000đ; `> 3 km`: 20.000đ).

---

## 3. Tech Stack

- **Frontend (`frontend/`):** Next.js (App Router, TypeScript), Tailwind CSS, Zustand, React Leaflet (OpenStreetMap), Socket.io-client, Vitest & Testing Library.
- **Backend (`backend/`):** Express, TypeScript (`routes → controllers → services → prisma`), Prisma ORM, PostgreSQL, Socket.io, Zod, bcryptjs, jsonwebtoken, Vitest & Supertest.
- **Hạ tầng local:** Docker Compose (PostgreSQL 16).

---

## 4. Cấu trúc thư mục (dự kiến sau khi hoàn thiện)

```text
LaundryGo/
├── docs/
│   ├── design.md                        # Tài liệu thiết kế hệ thống chi tiết
│   └── plan.md                          # Kế hoạch triển khai theo 4 Phase & checklist
├── docker-compose.yml                   # PostgreSQL 16 local
├── .gitignore
├── README.md
├── frontend/                            # Next.js App Router + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx               # App shell & font/theme
│   │   │   ├── globals.css
│   │   │   ├── page.tsx                 # Trang chủ Khách (danh sách ưu tiên còn slot + bật Bản đồ)
│   │   │   ├── login/page.tsx           # Đăng nhập
│   │   │   ├── register/page.tsx        # Đăng ký Khách hàng (CUSTOMER)
│   │   │   ├── shops/[id]/page.tsx      # Chi tiết tiệm, gợi ý thay thế & đặt đơn
│   │   │   ├── orders/page.tsx          # Lịch sử đơn hàng của Khách
│   │   │   ├── orders/[id]/page.tsx     # Theo dõi đơn realtime, thanh toán MOCK_QR & đánh giá
│   │   │   ├── shop-owner/page.tsx      # Dashboard Chủ tiệm (quản lý slot & xử lý đơn)
│   │   │   └── shipper/page.tsx         # Hàng đợi cuốc & thao tác lấy/trả đồ cho Shipper
│   │   ├── components/
│   │   │   ├── AppHeader.tsx
│   │   │   ├── DemoRoleSwitcher.tsx     # Chuyển nhanh 3 vai trò khi bật chế độ demo
│   │   │   ├── SlotBadge.tsx
│   │   │   ├── ShopCard.tsx
│   │   │   ├── LocationPicker.tsx       # Chọn cụm nhà trọ mẫu / tọa độ
│   │   │   ├── ShopMap.tsx              # Dynamic wrapper (ssr: false)
│   │   │   ├── ShopMapClient.tsx        # Bản đồ Leaflet + OpenStreetMap
│   │   │   ├── OrderStepper.tsx         # Thanh tiến độ đơn 7 bước
│   │   │   ├── MockQrModal.tsx          # Modal thanh toán QR giả lập
│   │   │   ├── ReviewForm.tsx
│   │   │   ├── SlotManagerGrid.tsx      # Chỉnh nhanh maxSlots cho 3 ca
│   │   │   └── ShipperJobCard.tsx
│   │   ├── lib/
│   │   │   ├── api.ts                   # API client gắn Bearer JWT
│   │   │   ├── auth-store.ts            # Zustand store lưu riêng theo tab (sessionStorage)
│   │   │   └── socket.ts                # Socket.io client
│   │   └── types/
│   │       └── api.ts                   # DTO & enum contracts dùng chung với Backend
│   ├── tests/
│   │   ├── auth-store.test.ts
│   │   ├── discover-view.test.tsx
│   │   ├── order-flow.test.tsx
│   │   └── portals.test.tsx
│   ├── .env.example
│   ├── next.config.ts
│   ├── postcss.config.mjs
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   └── package.json
└── backend/                             # Express + TypeScript + Prisma + Socket.io
    ├── prisma/
    │   ├── schema.prisma                # PostgreSQL schema
    │   └── seed.ts                      # Dữ liệu mẫu giờ cao điểm & 3 tài khoản demo
    ├── src/
    │   ├── config/
    │   │   ├── env.ts
    │   │   ├── prisma.ts
    │   │   └── socket.ts                # Khởi tạo Socket.io & emitters
    │   ├── middlewares/
    │   │   ├── auth.ts                  # Xác thực JWT & authorizeRoles
    │   │   ├── errorHandler.ts
    │   │   └── validate.ts              # Zod request validator
    │   ├── utils/
    │   │   └── geo.ts                   # Haversine, bậc phí ship & ca mặc định (UTC+7)
    │   ├── services/
    │   │   ├── pricing.ts               # Tính tiền có sàn minQuantity
    │   │   ├── order-transitions.ts     # State machine kiểm soát chuyển trạng thái đơn
    │   │   ├── auth.service.ts
    │   │   ├── shop.service.ts
    │   │   ├── order.service.ts         # Transaction chống đặt lố slot & hoàn slot khi hủy
    │   │   ├── shopOwner.service.ts
    │   │   └── shipper.service.ts
    │   ├── controllers/
    │   │   ├── auth.controller.ts
    │   │   ├── shop.controller.ts
    │   │   ├── order.controller.ts
    │   │   ├── shopOwner.controller.ts
    │   │   └── shipper.controller.ts
    │   ├── routes/
    │   │   ├── auth.routes.ts
    │   │   ├── shop.routes.ts
    │   │   ├── order.routes.ts
    │   │   ├── shopOwner.routes.ts
    │   │   └── shipper.routes.ts
    │   ├── app.ts
    │   └── server.ts
    ├── tests/
    │   ├── env-smoke.test.ts
    │   ├── auth.test.ts
    │   ├── shop-discovery.test.ts
    │   ├── order-booking.test.ts
    │   ├── order-lifecycle.test.ts
    │   └── e2e-flow.test.ts
    ├── .env.example
    ├── tsconfig.json
    ├── vitest.config.ts
    └── package.json
```

---

## 5. Hướng dẫn chạy local

1. **Khởi động PostgreSQL:**
   ```bash
   docker compose up -d
   ```
2. **Cài đặt & chạy Backend (`http://localhost:4000`):**
   ```powershell
   cd backend
   copy .env.example .env
   npm install
   npx prisma migrate dev --name init
   npx prisma db seed
   npm run dev
   ```
3. **Cài đặt & chạy Frontend (`http://localhost:3000`):**
   ```powershell
   cd frontend
   copy .env.example .env.local
   npm install
   npm run dev
   ```

*(Từ những lần chạy sau không cần chạy lại `npm install` hay `prisma migrate dev` — chỉ cần `docker compose up -d` và `npm run dev` ở 2 terminal.)*

### Tài khoản demo mặc định (sau khi seed)
- **Khách hàng:** `customer@laundrygo.demo` / `password123`
- **Chủ tiệm:** `owner@laundrygo.demo` / `password123`
- **Shipper:** `shipper@laundrygo.demo` / `password123`

---

## 6. Kịch bản Demo 3 Tab Realtime

Nhờ lưu JWT riêng theo từng tab bằng `sessionStorage`, bạn có thể mở **3 tab trên cùng trình duyệt** tại `http://localhost:3000`:

1. **Tab 1 — Khách hàng:** Bấm nút **Khách** trên thanh Demo. Trang chủ tự động xếp tiệm còn slot lên đầu; bấm vào tiệm gần KTX đang kín slot (`0/6`) để xem banner gợi ý tiệm thay thế, sau đó chọn **Tiệm Giặt Sạch Cô Ba** và đặt đơn (`MOCK_QR`).
2. **Tab 2 — Shipper:** Bấm nút **Shipper** trên thanh Demo → vào tab **Cuốc khả dụng** → nhận cuốc lấy đồ → chuyển sang **Đơn của tôi** → nhập cân nặng thực tế (vd `4.5 kg`) → bấm **Xác nhận đã lấy đồ**.
3. **Tab 1 — Khách hàng:** Quan sát thanh tiến độ và tổng tiền trên `/orders/[id]` tự cập nhật realtime → bấm **Thanh toán QR** để xác nhận thanh toán giả lập.
4. **Tab 3 — Chủ tiệm:** Bấm nút **Chủ tiệm** trên thanh Demo → vào tab **Đang tại tiệm** → bấm **Xác nhận nhận đồ & Bắt đầu giặt** → bấm **Báo giặt xong (Chờ ship trả)**.
5. **Tab 2 — Shipper:** Nhận cuốc trả đồ → thấy nhãn **Đã thanh toán QR — chỉ cần giao đồ** → bấm **Xác nhận đã giao trả đồ**.
6. **Tab 1 — Khách hàng:** Đơn chuyển sang **Hoàn tất**, gửi đánh giá 5 sao cho tiệm.

---

## 7. Chạy kiểm thử tự động

```powershell
# Backend unit tests + TypeScript check
cd backend
npx vitest run tests/env-smoke.test.ts tests/shop-discovery.test.ts tests/order-booking.test.ts tests/order-lifecycle.test.ts
npx tsc --noEmit

# Backend E2E test (cần PostgreSQL đã migrate & seed)
$env:RUN_DB_E2E="true"
npx vitest run tests/auth.test.ts tests/e2e-flow.test.ts

# Frontend tests + production build
cd ..\frontend
npx vitest run
npm run build
```

---

## 8. Tài liệu dự án

- [docs/design.md](docs/design.md): Thiết kế kiến trúc, database schema, API, Socket.io events và UI/UX.
- [docs/plan.md](docs/plan.md): Kế hoạch triển khai chi tiết chia theo 4 Phase (Khởi tạo → Giao diện chính → Dữ liệu/API → Kiểm thử & polish).

