# LaundryGo — Tài liệu Thiết kế Hệ thống (Design Doc)

> **Trạng thái:** Bản dự thảo hoàn chỉnh (chờ duyệt trước khi lập kế hoạch chi tiết vào `docs/plan.md`)  
> **Quy mô:** Dự án Web-App Fullstack tách biệt `frontend/` và `backend/`  
> **Mục tiêu sử dụng:** Sản phẩm đồ án / portfolio chạy end-to-end 3 vai trò theo thời gian thực

---

## 1. Mục tiêu & Bài toán cốt lõi (Intent & Why)

**LaundryGo** là nền tảng web-app thu gom, giặt ủi và giao trả quần áo kết nối các tiệm giặt ủi khu vực với người thuê trọ (sinh viên, công nhân, dân văn phòng).

### Bài toán trọng tâm của phiên bản v1
Vào **giờ cao điểm** (cuối tuần, buổi tối, ngày mưa), khách hàng thường gặp cảnh tiệm giặt quen bị quá tải, hết chỗ nhận đơn và không biết tiệm nào gần đó còn nhận giặt. Phiên bản v1 giải quyết trực tiếp nút thắt này:
- Cho phép khách **xem ngay tình trạng slot trống** của các tiệm quanh khu trọ.
- Khi tiệm mục tiêu đã đầy (`0 slot`), hệ thống **tự động đề xuất các tiệm lân cận còn slot** kèm khoảng cách, đơn giá và thời gian hoàn trả dự kiến.
- Tích hợp **đặt ship 2 chiều (lấy đồ & trả đồ)** khép kín trên cùng một ứng dụng với 3 vai trò độc lập.

---

## 2. Phạm vi: Goals, Non-Goals & Anti-Goals

### Goals (Mục tiêu phải đạt)
1. **3 cổng vai trò độc lập:** Khách hàng (`CUSTOMER`), Chủ tiệm (`SHOP_OWNER`), và Shipper (`SHIPPER`) tương tác chéo trên một vòng đời đơn hàng thống nhất.
2. **Smart Slot Discovery:** Tìm kiếm và xếp hạng tiệm ưu tiên còn slot gần khách nhất; gợi ý tiệm thay thế ngay khi tiệm đang xem hết slot.
3. **Chống đặt lố slot (Anti-overbooking):** Cập nhật trừ/hoàn slot bằng transaction nguyên tử tại cơ sở dữ liệu.
4. **Minh bạch cân nặng & giá:** Hỗ trợ ước lượng kg khi đặt và cập nhật số kg thực tế khi Shipper/Chủ tiệm nhận đồ.
5. **Cập nhật realtime:** Dùng Socket.io để 3 tab trình duyệt (Khách — Chủ tiệm — Shipper) phản hồi tức thì khi demo.

### Non-Goals (Ngoài phạm vi v1)
- Không tích hợp cổng thanh toán tiền thật (MoMo/VNPay/ZaloPay) hay API đối tác giao hàng ngoài (Grab/AhaMove); dùng **COD** và **QR chuyển khoản giả lập**.
- Không tích hợp OTP SMS thật hoặc bản đồ trả phí (Google Maps API).
- Không theo dõi GPS di chuyển liên tục từng giây của Shipper ngoài thực địa.
- Không làm ứng dụng di động native (iOS/Android); chỉ tập trung Web-App responsive mobile-first.

### Anti-Goals (Những lỗi khiến sản phẩm thất bại dù chạy kỹ thuật)
- **Đặt vượt hạn mức slot:** Hai khách bấm đặt cùng lúc ở slot cuối cùng làm `bookedSlots > maxSlots`.
- **Ngõ cụt giờ cao điểm:** Tiệm hết chỗ chỉ hiện thông báo lỗi mà không dẫn khách tới tiệm gần nhất còn chỗ.
- **Lệch session khi demo đa vai trò:** Dùng cookie chung khiến mở 3 tab cho 3 vai trò trên cùng trình duyệt bị ghi đè đăng nhập.

---

## 3. Ràng buộc & Các lựa chọn mặc định (Constraints & Defaults)

- **Dịch vụ miễn phí / chạy local dễ dàng:** PostgreSQL, Leaflet + OpenStreetMap (không cần billing key), tính khoảng cách bằng công thức Haversine.
- **Dữ liệu demo (Seed data):** Cần tạo sẵn cụm nhà trọ mẫu, 6–8 tiệm giặt phân bố theo bán kính (trong đó có tiệm cố tình set đầy slot ca hiện tại để trình diễn tính năng gợi ý tiệm lân cận), cùng 3 tài khoản mẫu cho 3 vai trò.
- **Các quy ước nghiệp vụ mặc định (đề xuất chốt cho v1):**
  - **Khung giờ (Shift) & Chế độ Demo mọi lúc:** Chia cố định 3 ca/ngày — Sáng (`08:00–12:00`), Chiều (`13:00–17:00`), Tối (`18:00–21:00`). Giao diện tự chọn mặc định ca đang diễn ra (hoặc ca gần nhất kế tiếp), nhưng **không chặn cứng đặt đơn theo đồng hồ thực tế** trong v1 để có thể test/demo bất kỳ lúc nào trong ngày miễn `availableSlots > 0`.
  - **Phí ship 2 chiều:** Tính theo khoảng cách từ trọ tới tiệm ($\le 1\text{ km}$: 10.000đ; $> 1\text{–}3\text{ km}$: 15.000đ; $> 3\text{ km}$: 20.000đ).
  - **Hủy đơn:** Khách chỉ được hủy khi đơn đang ở `PENDING_PICKUP` hoặc `PICKUP_ASSIGNED` (trước khi lấy đồ), hệ thống tự hoàn lại 1 slot.

---

## 4. Các phương án kỹ thuật đã cân nhắc (Approaches)

Trước khi chốt kiến trúc `backend/`, 3 phương án đã được đánh giá dựa trên cấu trúc tách `frontend/` (Next.js + TypeScript) và `backend/` (Node.js + TypeScript + Prisma + PostgreSQL):

| Phương án | Mô tả | Đánh đổi (Trade-offs) | Trạng thái |
| :--- | :--- | :--- | :--- |
| **Hướng A: Express + TypeScript (Layered REST) + Socket.io** | `backend/` chia tầng `routes → controllers → services → prisma`, dùng `prisma.$transaction` chống trùng slot và Socket.io đẩy trạng thái realtime. | Code gọn, ít boilerplate, tốc độ hoàn thiện v1 nhanh mà vẫn đảm bảo hiệu ứng demo 3 tab realtime mượt. | **Đã chọn** |
| **Hướng B: NestJS + TypeScript + WebSocket Gateway** | Chia module DI chặt chẽ (`auth`, `shops`, `slots`, `orders`, `shipper`), tích hợp Swagger. | Cấu trúc enterprise đẹp trên CV nhưng nhiều boilerplate, tăng ~30–40% thời gian dựng v1. | Loại |
| **Hướng C: Express + REST thuần + Polling** | Không dùng WebSocket; `frontend/` tự gọi lại API mỗi 5–10 giây để đồng bộ. | Dễ deploy free tier hơn nhưng độ trễ khi demo chéo 3 vai trò làm giảm trải nghiệm trực tiếp. | Loại |

**Lý do chọn Hướng A:** Cân bằng tốt nhất giữa độ gọn để hoàn thiện trọn vẹn cho đồ án/portfolio và tính thuyết phục khi trình diễn tương tác realtime giữa 3 vai trò.

---

## 5. Kiến trúc hệ thống & Cấu trúc thư mục

Dự án tách làm 2 thư mục ngang cấp trong repository `LaundryGo`:

```text
LaundryGo/
├── docs/
│   ├── design.md
│   └── plan.md
├── frontend/                  # Next.js App Router + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── app/               # Routes: /, /shops/[id], /orders/[id], /shop-owner/*, /shipper/*, /login
│   │   ├── components/        # UI dùng chung, ShopCard, SlotBadge, LeafletMap, DemoRoleSwitcher
│   │   ├── lib/               # API client (Axios/Fetch), Socket.io client, Tab-isolated Auth store
│   │   └── types/             # TypeScript interfaces khớp DTO từ backend
│   └── package.json
└── backend/                   # Express + TypeScript + Prisma + Socket.io
    ├── prisma/
    │   ├── schema.prisma      # PostgreSQL schema
    │   └── seed.ts            # Dữ liệu mẫu giờ cao điểm & 3 role demo
    ├── src/
    │   ├── config/            # env, cors, socket
    │   ├── middlewares/       # auth JWT, role guard, Zod validator, error handler
    │   ├── routes/            # auth, shops, orders, shopOwner, shipper
    │   ├── controllers/
    │   ├── services/          # logic Haversine, atomic slot transaction, state transitions
    │   └── app.ts & server.ts
    └── package.json
```

---

## 6. Thiết kế Nghiệp vụ Cốt lõi

### 6.1. Cơ chế Slot & Khám phá tiệm giờ cao điểm
- Chủ tiệm cấu hình `maxSlots` cho mỗi ca (`MORNING`, `AFTERNOON`, `EVENING`) theo ngày (`YYYY-MM-DD`). Nếu chưa tạo riêng cho ngày hôm nay/ngày mai, hệ thống khởi tạo mặc định từ cấu hình chuẩn của tiệm hoặc cho chủ tiệm bật nhanh.
- `availableSlots = maxSlots - bookedSlots`. Khi đặt đơn chỉ kiểm tra `date` hợp lệ (hôm nay/ngày mai) và `availableSlots > 0`, không chặn cứng theo giờ đồng hồ thực tế để đảm bảo test demo 24/7.
- **Thuật toán tìm kiếm (`GET /api/v1/shops/discover`):**
  1. Nếu client không truyền `shift`, backend tự chọn ca mặc định theo giờ hiện tại (UTC+7): `< 12:00` → `MORNING`, `12:00–17:00` → `AFTERNOON`, `> 17:00` → `EVENING`.
  2. Lọc các tiệm đang mở (`isOpen = true`) trong bán kính tìm kiếm (mặc định `5 km`, mở rộng tối đa `10 km` nếu không đủ kết quả).
  3. Tính khoảng cách `distanceKm` bằng Haversine từ tọa độ khách `(lat, lng)` đến từng tiệm.
  4. Mặc định luôn đẩy nhóm **`availableSlots > 0` lên đầu**, sau đó sắp xếp theo tiêu chí khách chọn (`distance` mặc định, `price`, hoặc `earliestReturn`).
  5. Nếu bộ lọc có `onlyAvailable=true` thì chỉ trả tiệm còn slot; nếu khách truy cập trực tiếp vào một tiệm đã `availableSlots === 0`, API `GET /api/v1/shops/:id` trả thêm danh sách `alternatives` (tối đa 3 tiệm gần nhất còn slot ở cùng ca).

### 6.2. Vòng đời đơn hàng (State Machine)

```text
[Khách đặt đơn]
      │ (Transaction: kiểm tra & tăng bookedSlots +1)
      ▼
PENDING_PICKUP ──(Khách hủy)──► CANCELLED (hoàn bookedSlots -1)
      │
      │ (Shipper nhận cuốc lấy)
      ▼
PICKUP_ASSIGNED ──(Khách hủy)──► CANCELLED (hoàn bookedSlots -1)
      │
      │ (Shipper đến trọ lấy đồ + nhập actualWeightKg)
      ▼
  PICKED_UP
      │
      │ (Chủ tiệm nhận đồ tại tiệm, chốt lại actualWeightKg nếu lệch)
      ▼
   WASHING
      │
      │ (Chủ tiệm báo giặt xong)
      ▼
READY_FOR_RETURN
      │
      │ (Shipper nhận cuốc trả đồ)
      ▼
DELIVERING_RETURN
      │
      │ (Shipper giao trả tận phòng + xác nhận thu COD/QR)
      ▼
  COMPLETED ──► (Khách có thể gửi Review 1 lần)
```

### 6.3. Tính tiền, Trọng lượng & Thanh toán
- Lúc đặt đơn (`POST /orders`), khách chọn dịch vụ (`ShopService`), nhập `estimatedWeightKg` (ví dụ 3 kg), và **chỉ chọn phương thức thanh toán** (`COD` hoặc `MOCK_QR`); `paymentStatus` khởi tạo là `UNPAID`. Giá tạm tính:  
  `estimatedTotal = max(estimatedWeightKg, minQuantity) * unitPrice + shippingFee`.
- Khi Shipper chuyển sang `PICKED_UP` (hoặc Chủ tiệm chỉnh lại khi xác nhận `WASHING`), hệ thống cập nhật `actualWeightKg`, tính lại `totalAmount` thực tế cuối cùng, ghi log vào `OrderStatusHistory` và bắn Socket event cho Khách thấy ngay.
- **Thanh toán `MOCK_QR` & `COD`:**
  - Nếu khách chọn `MOCK_QR`, sau khi đơn đã có `actualWeightKg` (từ `PICKED_UP` đến trước khi `COMPLETED`), khách mở trang theo dõi đơn (`/orders/[id]`) để hiện modal QR giả lập đúng `totalAmount` cuối cùng và bấm *"Xác nhận đã chuyển khoản"* (`paymentStatus` → `PAID`).
  - Khi Shipper bấm `complete-return` giao tận tay: nếu `paymentStatus` vẫn là `UNPAID` (khách chọn `COD` hoặc chưa quét `MOCK_QR`), Shipper xác nhận thu tiền tại cửa và hệ thống cập nhật `paymentStatus = PAID`. Nếu đã `PAID` từ trước qua `MOCK_QR`, Shipper chỉ cần xác nhận đã giao đồ thành công.

---

## 7. Thiết kế Cơ sở dữ liệu (PostgreSQL + Prisma)

### Các thực thể chính
- **`User`**: `id` (UUID), `email` (unique), `passwordHash`, `fullName`, `phone`, `role` (`CUSTOMER | SHOP_OWNER | SHIPPER`), `defaultAddress`, `lat`, `lng`, `createdAt`.
- **`LaundryShop`**: `id`, `ownerId` (FK → User, 1-1 cho v1), `name`, `address`, `lat`, `lng`, `phone`, `description`, `isOpen`, `turnaroundHours` (số giờ hoàn trả ước tính), `ratingAvg`, `ratingCount`, `createdAt`.
- **`ShopService`**: `id`, `shopId` (FK), `name` (vd: Giặt sấy thường, Giặt hấp, Chăn mền), `unit` (`KG | ITEM`), `price` (integer VNĐ), `minQuantity` (float, vd: `2.0`).
- **`TimeSlot`**: `id`, `shopId` (FK), `date` (string `YYYY-MM-DD`), `shift` (`MORNING | AFTERNOON | EVENING`), `maxSlots`, `bookedSlots`, unique index `(shopId, date, shift)`.
- **`Order`**: `id`, `code` (vd `LG-1042`), `customerId` (FK), `shopId` (FK), `timeSlotId` (FK), `serviceId` (FK), `pickupAddress`, `pickupLat`, `pickupLng`, `distanceKm`, `estimatedWeightKg`, `actualWeightKg` (nullable), `unitPrice`, `shippingFee`, `totalAmount`, `paymentMethod` (`COD | MOCK_QR`), `paymentStatus` (`UNPAID | PAID`), `status` (enum 8 trạng thái), `pickupNote`, `pickupShipperId` (FK nullable), `returnShipperId` (FK nullable), `estimatedReturnAt`, `createdAt`, `updatedAt`.
- **`OrderStatusHistory`**: `id`, `orderId` (FK), `status`, `actorId` (FK), `note`, `createdAt`.
- **`Review`**: `id`, `orderId` (FK unique), `customerId` (FK), `shopId` (FK), `rating` (1–5), `comment`, `createdAt`.

---

## 8. Auth, Phân quyền & Cơ chế Demo đa tab

- **Xác thực & Phạm vi đăng ký:** JWT Bearer Token (`Authorization: Bearer <token>`), mật khẩu băm bằng `bcryptjs`, middleware `authenticate` xác thực token và `authorizeRoles(...)` khóa chặt từng nhóm API theo role. Form đăng ký công khai (`POST /api/v1/auth/register`) **chỉ tạo tài khoản `CUSTOMER`**; các tài khoản `SHOP_OWNER` và `SHIPPER` được khởi tạo sẵn qua `seed.ts` (đăng nhập bằng `/auth/login` hoặc nút Demo Switcher), không cần luồng tự đăng ký mở tiệm/CRUD dịch vụ trong v1.
- **Quản lý phiên trên Frontend cho Demo 3 tab:** Lưu token trong **`sessionStorage`** (thay vì cookie dùng chung hoặc `localStorage` ghi đè nhau) để người dùng/giám khảo có thể mở **3 tab trên cùng một trình duyệt** (Tab 1: Khách, Tab 2: Shipper, Tab 3: Chủ tiệm) thao tác qua lại trực tiếp.
- **Thanh Demo Role Switcher:** Chỉ kích hoạt khi `ENABLE_DEMO_AUTH=true` ở backend và `NEXT_PUBLIC_ENABLE_DEMO_AUTH=true` ở frontend. Gọi `POST /api/v1/auth/demo-login` với `{ role }` để đổi nhanh sang 1 trong 3 tài khoản seed mẫu mà không cần nhập lại mật khẩu.

---

## 9. Thiết kế API & Realtime Events

### REST Endpoints (`/api/v1`)
- **Auth:**
  - `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/demo-login`
- **Khách hàng:**
  - `GET /shops/discover` (query: `lat`, `lng`, `date`, `shift`, `onlyAvailable`, `sortBy`, `q`)
  - `GET /shops/:id` (trả chi tiết, dịch vụ, slots hôm nay/ngày mai, reviews, và `alternatives` nếu slot đầy)
  - `POST /orders` (tạo đơn + chọn phương thức thanh toán + atomic trừ slot)
  - `GET /orders/my`, `GET /orders/:id`
  - `PATCH /orders/:id/cancel`
  - `PATCH /orders/:id/mock-pay` (chỉ hợp lệ với `MOCK_QR` khi đã có `actualWeightKg` và `paymentStatus = UNPAID`, chuyển sang `PAID`)
  - `POST /orders/:id/review`
- **Chủ tiệm (`SHOP_OWNER`):**
  - `GET /shop-owner/dashboard`
  - `PUT /shop-owner/slots` (cập nhật `maxSlots` cho một ngày/ca)
  - `GET /shop-owner/orders`
  - `PATCH /shop-owner/orders/:id/status` (chuyển `WASHING` — kèm tùy chọn sửa `actualWeightKg` — hoặc `READY_FOR_RETURN`)
- **Shipper (`SHIPPER`):**
  - `GET /shipper/jobs` (cuốc `PENDING_PICKUP` hoặc `READY_FOR_RETURN` chưa có shipper nhận)
  - `GET /shipper/my-jobs` (các cuốc đang giữ & đã xong)
  - `PATCH /shipper/orders/:id/accept-pickup`
  - `PATCH /shipper/orders/:id/confirm-pickup` (nhập `actualWeightKg`, ghi chú đồ, chuyển `PICKED_UP`)
  - `PATCH /shipper/orders/:id/accept-return`
  - `PATCH /shipper/orders/:id/complete-return` (chuyển `COMPLETED`, nếu `paymentStatus = UNPAID` thì đánh dấu `PAID`)

### Socket.io Events
- Client join room theo vai trò/ngữ cảnh: `discover` (trang tìm tiệm), `order:{orderId}`, `shop:{shopId}`, `shippers:pool`.
- Sự kiện phát từ server:
  - `slot:updated` → `{ shopId, timeSlotId, date, shift, availableSlots, maxSlots }`
  - `order:status_changed` → `{ orderId, status, actualWeightKg, totalAmount, updatedAt }`
  - `shipper:job_available` → `{ orderId, code, jobType: 'PICKUP' | 'RETURN', shopName, pickupAddress, distanceKm, shippingFee }`

---

## 10. Thiết kế Giao diện (UI/UX)

- **Phong cách:** Sạch sẽ, tươi sáng (nền `#F8FAFC`, card trắng `#FFFFFF`, màu nhấn xanh dương `#0EA5E9` / xanh ngọc `#14B8A6`). Badge slot dùng màu ngữ nghĩa: Xanh lá (còn $\ge 3$ slot), Vàng cam (còn $1\text{–}2$ slot), Đỏ (hết slot).
- **Bố cục theo vai trò:**
  - **Khách hàng (Mobile-first):**
    - Thanh trên cùng: Chọn địa chỉ trọ (có sẵn vài cụm trọ mẫu để đổi tọa độ nhanh hoặc chọn trên map) + Thanh Demo Switcher.
    - Trang chủ: Ô tìm kiếm + bộ lọc (`Còn slot ngay`, `Gần nhất`, `Giá rẻ`), **mặc định hiển thị Danh sách thẻ tiệm ưu tiên còn slot**, kèm nút chuyển đổi sang **Bản đồ khu vực (Leaflet + OpenStreetMap)**.
    - Nếu tiệm có đánh dấu hết chỗ, hiện banner gợi ý *"Tiệm đang kín slot — Top tiệm còn chỗ gần bạn"*.
    - Trang chi tiết & đặt đơn: Chọn ca còn slot (kèm nhãn trạng thái ca, không khóa giờ khi demo), chọn dịch vụ, kéo/nhập số kg ước lượng, chọn `COD` hoặc `MOCK_QR`, xem bảng giá tạm tính minh bạch trước khi xác nhận.
    - Trang theo dõi đơn: Thanh tiến độ 7 bước cập nhật realtime + hiển thị số kg & tổng tiền thực tế sau khi lấy đồ + nút mở modal thanh toán `MOCK_QR` (khi chọn `MOCK_QR` và đã có cân nặng thực tế) + form đánh giá khi `COMPLETED`.
  - **Chủ tiệm (Responsive Dashboard):**
    - Bảng chỉnh nhanh `maxSlots` cho 3 ca hôm nay/ngày mai (nút `-` / `+` trực quan).
    - Danh sách đơn chia tab (`Chờ lấy`, `Đang tại tiệm`, `Chờ ship trả`, `Hoàn tất`), cho phép chỉnh `actualWeightKg` khi nhận vào giặt và bấm 1 chạm báo `Giặt xong`.
  - **Shipper (Mobile-first Queue):**
    - 2 tab rõ ràng: **Cuốc khả dụng** (`Lấy đồ` / `Trả đồ`) và **Đơn của tôi**.
    - Thao tác gọn ngoài đường: Nhận cuốc → Xem địa chỉ trọ & tiệm → Nhập cân nặng thực tế + ghi chú → Xác nhận hoàn thành & thu tiền.

---

## 11. Phần để lại cho bước triển khai chi tiết (Left to the Builder)

Các chi tiết cài đặt mức code sẽ được cụ thể hóa trong `docs/plan.md` và quá trình lập trình:
- Bộ UI component cụ thể (dùng Tailwind thuần hay cài thêm `lucide-react` / `shadcn/ui`).
- File `docker-compose.yml` cho PostgreSQL local để dev setup 1 lệnh.
- Bộ test unit/integration (ví dụ kiểm thử race-condition transaction trừ slot và state machine chuyển trạng thái đơn).
- Chi tiết nội dung thông báo tiếng Việt, trạng thái loading/empty/error trên từng màn hình.
