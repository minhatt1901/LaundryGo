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

## 4. Cấu trúc thư mục

```text
LaundryGo/
├── docs/
│   ├── design.md          # Tài liệu thiết kế hệ thống chi tiết
│   └── plan.md            # Kế hoạch triển khai theo 4 Phase & checklist
├── docker-compose.yml     # PostgreSQL local (sẽ tạo ở Phase 1)
├── frontend/              # Next.js App Router + Tailwind CSS + Leaflet
└── backend/               # Express + TypeScript + Prisma + Socket.io
```

---

## 5. Hướng dẫn chạy local (khi hoàn thiện mã nguồn)

> **Lưu ý:** Dự án hiện đang ở giai đoạn hoàn thiện thiết kế và kế hoạch triển khai ([docs/design.md](docs/design.md), [docs/plan.md](docs/plan.md)). Các lệnh dưới đây sẽ hoạt động sau khi hoàn thành Phase 1–3.

1. **Khởi động PostgreSQL:**
   ```bash
   docker compose up -d
   ```
2. **Cài đặt & chạy Backend:**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npx prisma migrate dev --name init
   npx prisma db seed
   npm run dev
   ```
3. **Cài đặt & chạy Frontend:**
   ```bash
   cd frontend
   cp .env.example .env.local
   npm install
   npm run dev
   ```

### Tài khoản demo mặc định (sau khi seed)
- **Khách hàng:** `customer@laundrygo.demo` / `password123`
- **Chủ tiệm:** `owner@laundrygo.demo` / `password123`
- **Shipper:** `shipper@laundrygo.demo` / `password123`

*(Có thể bật `ENABLE_DEMO_AUTH=true` ở backend và `NEXT_PUBLIC_ENABLE_DEMO_AUTH=true` ở frontend để dùng thanh chuyển nhanh 3 vai trò.)*

---

## 6. Tài liệu dự án

- [docs/design.md](docs/design.md): Thiết kế kiến trúc, database schema, API, Socket.io events và UI/UX.
- [docs/plan.md](docs/plan.md): Kế hoạch triển khai chi tiết chia theo 4 Phase (Khởi tạo → Giao diện chính → Dữ liệu/API → Kiểm thử & polish).
