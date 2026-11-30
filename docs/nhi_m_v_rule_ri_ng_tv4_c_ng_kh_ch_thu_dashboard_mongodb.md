# NHIỆM VỤ & RULE RIÊNG — THÀNH VIÊN 4 (CỔNG KHÁCH THUÊ, BÁO SỰ CỐ & DASHBOARD)

**Phạm vi phụ trách:** Cổng Khách thuê (Xem phòng, bạn cùng phòng, hóa đơn & mã VietQR), Quản lý Báo cáo Sự cố 2 chiều (Khách gửi $\leftrightarrow$ Chủ trọ xử lý), Dashboard Thống kê Tổng quan cho Admin và Script tạo dữ liệu mẫu (`seed.js`).
**Quy tắc vàng:** Đính kèm `AI_RULES.md` cùng file này khi làm việc với AI. Chỉ thao tác trên các file được liệt kê ở Mục 1.

---

## 1. Danh sách File bạn Được phép Tạo & Sửa

### Backend (`/server/`)
* `src/routes/tenantPortal.routes.js` & `src/controllers/tenantPortal.controller.js`
* `src/routes/maintenance.routes.js` & `src/controllers/maintenance.controller.js`
* `src/routes/dashboard.routes.js` & `src/controllers/dashboard.controller.js`
* `seed.js` (Script tạo dữ liệu mẫu chạy bằng lệnh `node server/seed.js` để cả nhóm có dữ liệu đẹp test và demo).

### Frontend (`/client/src/`)
* `pages/tenant/MyRoomPage.jsx`
* `pages/tenant/MyInvoicesPage.jsx`
* `pages/tenant/TenantMaintenancePage.jsx`
* `pages/admin/AdminMaintenancePage.jsx`
* `pages/admin/DashboardPage.jsx`
* Các modal/component con đặt trong `components/tenant-dashboard/` (ví dụ: `TenantInvoiceModal.jsx`, `MaintenanceModal.jsx`).

*(Lưu ý: KHÔNG sửa `server.js`, `App.jsx`, các file trong `server/src/models/`, `package.json`. Import sẵn các Model trong `src/models/` và dùng `verifyToken`, `requireAdmin`, `requireTenant`, `upload`, `axiosClient` do TV1 cung cấp).*

---

## 2. Chi tiết Chức năng & API cần xây dựng

### A. Cổng Khách thuê (`TENANT` only)
1. **`GET /api/tenant/my-room`**
   * **Truy vấn BẮT BUỘC bằng `$elemMatch`** để tìm đúng hợp đồng `ACTIVE` mà khách đang ở (tránh khớp nhầm người đã chuyển đi có `status: 'LEFT'`):

        const activeContract = await Contract.findOne({
          status: 'ACTIVE',
          tenants: {
            $elemMatch: { userId: req.user.userId, status: 'ACTIVE' }
          }
        }).populate('roomId').populate('tenants.userId', 'fullName phone');

   * Nếu không tìm thấy hợp đồng, trả về `success: true, data: null` để Frontend hiển thị thông báo *"Bạn hiện chưa có hợp đồng thuê phòng nào đang hiệu lực"*.
   * Nếu có, lọc danh sách thành viên cùng phòng có `status === 'ACTIVE'` kèm cờ `isRepresentative`.
2. **`GET /api/tenant/my-invoices`**
   * Tìm `activeContract` của `req.user.userId` bằng `$elemMatch` như trên.
   * Từ `activeContract.roomId._id` (hoặc `activeContract._id`), truy vấn danh sách hóa đơn chung của phòng:
     `Invoice.find({ contractId: activeContract._id }).sort({ year: -1, month: -1 })`.
   * Với hóa đơn đang `UNPAID`, tạo kèm đường dẫn ảnh `vietqrUrl` (dùng thông tin ngân hàng từ `src/config/pricing.js`) để khách quét mã thanh toán ngay.
   * **Bảo mật:** Mọi thành viên đang `ACTIVE` trong cùng phòng đều xem được hóa đơn chung, tuyệt đối không xem được hóa đơn của phòng khác.

### B. Quản lý Báo cáo Sự cố / Sửa chữa (2 chiều — `TENANT` & `ADMIN`)
1. **`GET /api/maintenance`** (Cần `verifyToken`, hỗ trợ lọc `?status=PENDING|IN_PROGRESS|DONE`)
   * Nếu `req.user.role === 'ADMIN'`: Lấy toàn bộ yêu cầu sửa chữa của dãy trọ, `.populate('roomId', 'roomNumber floor').populate('userId', 'fullName phone')`, sắp xếp mới nhất lên đầu (`sort({ createdAt: -1 })`).
   * Nếu `req.user.role === 'TENANT'`: Tìm `activeContract` của khách bằng `$elemMatch`, chỉ trả về các yêu cầu thuộc `roomId` của phòng khách đang ở.
2. **`POST /api/maintenance`** (`TENANT` only, dùng `upload.array('images', 3)` hoặc `upload.single('image')`)
   * **Body (`FormData`):** `title`, `description`, kèm file ảnh chụp hiện trạng.
   * **Validate:** Khách phải đang thuộc 1 hợp đồng `ACTIVE` (tìm qua `$elemMatch`), tự động gắn `roomId` từ hợp đồng đó và `userId: req.user.userId`, mặc định `status: 'PENDING'`.
3. **`PUT /api/maintenance/:id/status`** (`ADMIN` only, kiểm tra `ObjectId.isValid(id)`)
   * **Body:** `{ "status": "IN_PROGRESS", "adminNote": "Thợ sẽ qua lúc 14h chiều mai" }`
   * Cập nhật tiến độ xử lý (`PENDING` $\rightarrow$ `IN_PROGRESS` $\rightarrow$ `DONE`) và ghi chú phản hồi cho khách.

### C. Dashboard Thống kê Tổng quan (`ADMIN` only)
1. **`GET /api/dashboard/summary`**
   * **4 chỉ số KPI (dùng `countDocuments` & truy vấn gọn nhẹ):**
     1. Tổng số phòng (`Room.countDocuments()`) và số phòng đang thuê (`Room.countDocuments({ status: 'OCCUPIED' })`) để tính tỷ lệ lấp đầy.
     2. Tổng số khách đang lưu trú thực tế (đếm tổng số phần tử `status === 'ACTIVE'` trong mảng `tenants` của tất cả `Contract` có `status: 'ACTIVE'`).
     3. Doanh thu thực thu tháng hiện tại (tổng `totalAmount` của các `Invoice` tháng hiện tại có `status: 'PAID'`).
     4. Tổng tiền chưa thu (tổng `totalAmount` của các `Invoice` có `status: 'UNPAID'`).
   * **Khối cảnh báo nhanh:**
     * Danh sách các yêu cầu sự cố đang `status: 'PENDING'`.
     * Danh sách hợp đồng `ACTIVE` có `endDate` sắp hết hạn trong vòng 30 ngày tới.
2. **`GET /api/dashboard/revenue-chart`**
   * Dùng **MongoDB Aggregation Pipeline** trên model `Invoice`:
     * Bước 1 (`$match`): Lọc các hóa đơn trong 6 tháng gần nhất.
     * Bước 2 (`$group`): Gom nhóm theo `{ year: '$year', month: '$month' }` để tính tổng tiền đã thu (`paidRevenue`, với `status === 'PAID'`) và chưa thu (`unpaidRevenue`, với `status === 'UNPAID'`) bằng `$sum`.
     * Bước 3 (`$sort`): Sắp xếp tăng dần theo `_id.year` và `_id.month` để đổ thẳng vào biểu đồ cột `Recharts`.

### D. Script Tạo Dữ liệu Mẫu (`server/seed.js`)
* Viết 1 file `server/seed.js` độc lập: kết nối Mongoose qua `MONGODB_URI`, xóa sạch dữ liệu cũ, hash mật khẩu mặc định (`123456`) bằng `bcryptjs`, sau đó tạo bộ dữ liệu mẫu đẹp để demo:
  * 1 tài khoản `ADMIN` và 6–8 tài khoản `TENANT`.
  * 10 phòng (đủ 3 trạng thái `AVAILABLE`, `OCCUPIED`, `MAINTENANCE`, có sẵn mảng `amenities`).
  * Các hợp đồng `ACTIVE` (có phòng ở ghép 2–3 người, có 1 người `status: 'LEFT'` để minh họa lịch sử) và 1 hợp đồng sắp hết hạn trong 15 ngày.
  * Chỉ số điện nước và hóa đơn của 6 tháng gần nhất (đủ `PAID` và `UNPAID` để biểu đồ doanh thu lên cột đẹp).
  * 3–4 yêu cầu báo sửa chữa ở đủ 3 trạng thái (`PENDING`, `IN_PROGRESS`, `DONE`).

---

## 3. Giao diện Frontend (`pages/tenant/` & `pages/admin/`)
* **`MyRoomPage.jsx`:** Thẻ thông tin phòng đang ở (Số phòng, tầng, giá thuê, ngày bắt đầu/kết thúc hợp đồng, tiền cọc) và bảng/danh sách **Bạn cùng phòng** (gắn Tag "Người đại diện" cho chủ hợp đồng).
* **`MyInvoicesPage.jsx`:** Bảng lịch sử hóa đơn của phòng (`rowKey="_id"`), bấm "Xem chi tiết" mở Modal bảng kê từng khoản (`invoice.details`). Nếu hóa đơn `UNPAID`, hiển thị nổi bật **Mã VietQR động** kèm nút tải ảnh QR.
* **`TenantMaintenancePage.jsx`:** Form "Gửi yêu cầu sửa chữa" (Tiêu đề, mô tả, upload ảnh hiện trạng) và danh sách lịch sử yêu cầu kèm trạng thái + ghi chú phản hồi từ chủ trọ.
* **`AdminMaintenancePage.jsx`:** Bảng toàn bộ yêu cầu báo hỏng từ các phòng (`rowKey="_id"`), lọc theo trạng thái, xem ảnh phóng to (`Image` của Ant Design), và Modal cập nhật trạng thái + nhập ghi chú phản hồi.
* **`DashboardPage.jsx`:**
  * 4 thẻ KPI tổng quan (Ant Design `Card` + `Statistic`).
  * Biểu đồ cột (`BarChart` của `recharts`) so sánh doanh thu "Đã thu" và "Chưa thu" 6 tháng gần nhất.
  * 2 bảng nhỏ cảnh báo nhanh: Sự cố đang chờ xử lý & Hợp đồng sắp hết hạn trong 30 ngày.

---

## 4. Rule Chú ý Riêng cho AI của TV4
1. **Bắt buộc dùng `$elemMatch`:** Khi truy vấn phòng hoặc hóa đơn cho tài khoản `TENANT`, luôn dùng `$elemMatch: { userId: req.user.userId, status: 'ACTIVE' }` trên `Contract` để tránh khớp nhầm khách đã rời phòng (`status: 'LEFT'`).
2. **Dùng MongoDB Aggregation Pipeline cho Dashboard:** Không tải toàn bộ hóa đơn về Node.js rồi dùng vòng lặp `for` cộng tay; hãy gom nhóm ngay bằng `Invoice.aggregate([...])` và dùng `Room.countDocuments(...)` cho các thẻ số liệu.
3. **Ant Design Table:** Mọi bảng đều phải có `rowKey="_id"`. Khi gửi ảnh báo sự cố từ Frontend, đóng gói bằng `FormData` với header `'Content-Type': 'multipart/form-data'`.
4. **Bàn giao tài liệu:** Sau khi chạy xong, chụp ảnh màn hình Cổng khách thuê (có mã QR), luồng báo sự cố 2 chiều và Dashboard biểu đồ gửi TV1 ghép vào báo cáo.

---

## 5. Prompt mẫu để bắt đầu gửi cho AI
> "Tôi gửi bạn file `AI_RULES.md` và `TASK_TV4_TENANT_DASHBOARD.md`. Hãy làm từng cụm nhỏ cho tôi dễ hiểu và test: Bắt đầu với Backend cho **Cổng Khách thuê (`tenantPortal.routes.js`, `tenantPortal.controller.js`)** sử dụng `$elemMatch` trên Model `Contract` để lấy phòng đang ở và danh sách hóa đơn chung kèm mã VietQR. Sau đó giải thích ngắn luồng truy vấn."