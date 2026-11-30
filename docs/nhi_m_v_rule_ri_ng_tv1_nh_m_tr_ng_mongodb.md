# NHIỆM VỤ & RULE RIÊNG — THÀNH VIÊN 1 (NHÓM TRƯỞNG)

**Phạm vi phụ trách:** Dựng khung dự án (Skeleton), Cơ sở dữ liệu MongoDB Atlas & 6 file Mongoose Model, Xác thực & Phân quyền (Auth), Trang Công khai (Landing Page), Deploy và Quản lý tích hợp.
**Thứ tự ưu tiên:** PHẢI hoàn thành Giai đoạn 1 (Khung dự án + MongoDB Atlas + 6 Model + Auth + Layout chờ) trước để TV2, TV3, TV4 có nền tảng kéo về làm song song.

---

## 1. Danh sách File bạn Sở hữu & Phụ trách

### Backend (`/server`)
* **MongoDB Atlas:** Tạo 1 cụm miễn phí (gói **M0 Free**) $\rightarrow$ vào mục *Network Access* thêm IP `0.0.0.0/0` để máy của 3 thành viên còn lại và server Render sau này đều kết nối được. Lấy chuỗi `MONGODB_URI` lưu vào file `.env`.
* `src/config/db.js` (Kết nối MongoDB Atlas qua `mongoose.connect(process.env.MONGODB_URI)`).
* `src/config/pricing.js` (Hằng số đơn giá mặc định: điện `3500`, nước `20000`, wifi `100000`, rác `30000` / người + thông tin ngân hàng nhận VietQR).
* `src/models/` — **Viết khóa cứng 6 file Model** rồi đẩy lên nhánh `main` để 3 bạn kia chỉ việc `require` dùng chung:
  * `User.js`, `Room.js`, `Contract.js`, `UtilityReading.js`, `Invoice.js`, `MaintenanceRequest.js` (đúng 100% tên trường `camelCase`, `{ timestamps: true }`, và Compound Unique Index trong `AI_RULES.md`).
* `src/server.js` (Khởi tạo Express, CORS, static `/uploads`, gắn sẵn đường dẫn gốc cho tất cả các route của 4 thành viên).
* `src/middlewares/auth.middleware.js` (`verifyToken`, `requireAdmin`, `requireTenant`).
* `src/middlewares/upload.middleware.js` (Cấu hình `multer` lưu ảnh vào `server/uploads/`, giới hạn dung lượng 5MB, chỉ nhận `.jpg`, `.jpeg`, `.png`, `.webp`).
* `src/routes/auth.routes.js` & `src/controllers/auth.controller.js`.
* `src/routes/public.routes.js` & `src/controllers/public.controller.js`.

### Frontend (`/client`)
* `src/api/axiosClient.js` (Cấu hình `baseURL`, interceptor tự gắn `Bearer token`, tự xử lý khi gặp mã lỗi `401` thì đăng xuất về `/login`).
* `src/context/AuthContext.jsx` (Quản lý `user`, `token`, hàm `login`, `logout`, giữ trạng thái khi F5).
* `src/components/ProtectedRoute.jsx` (Chặn truy cập theo `allowedRoles`).
* `src/layouts/AdminLayout.jsx` (Sidebar có sẵn đủ menu: Dashboard, Phòng, Khách thuê, Hợp đồng, Điện nước, Hóa đơn, Sự cố + nút Đổi mật khẩu & Đăng xuất).
* `src/layouts/TenantLayout.jsx` (Sidebar có sẵn đủ menu: Phòng của tôi, Hóa đơn, Báo sự cố + nút Đổi mật khẩu & Đăng xuất).
* `src/App.jsx` (Định nghĩa sẵn toàn bộ Routes cho cả 4 người; các trang TV2/TV3/TV4 chưa làm thì tạm trỏ vào component rỗng Placeholder).
* `src/pages/auth/LoginPage.jsx` & `src/components/ChangePasswordModal.jsx`.
* `src/pages/public/LandingPage.jsx` & `src/pages/public/RoomDetailModal.jsx`.

---

## 2. Chi tiết Chức năng & API cần xây dựng

### A. Cụm Xác thực (Auth)
1. **`POST /api/auth/login`**
   * **Body:** `{ "phone": "...", "password": "..." }` (hoặc dùng email; truy vấn bằng `User.findOne({ $or: [{ phone: identifier }, { email: identifier }] })` hoặc `User.findOne({ email })`).
   * **Logic:** Tìm user trong collection `users`, kiểm tra mật khẩu bằng `bcryptjs.compare`. Tạo JWT với payload `{ userId: user._id, role: user.role, fullName: user.fullName }`. Trả về `{ token, user: { _id, fullName, phone, email, role } }`.
2. **`GET /api/auth/me`** (Cần `verifyToken`)
   * **Logic:** Trả về thông tin user hiện tại bằng `User.findById(req.user.userId).select('-password')`.
3. **`PUT /api/auth/change-password`** (Cần `verifyToken`)
   * **Body:** `{ "oldPassword": "...", "newPassword": "..." }`
   * **Validate:** `oldPassword` phải khớp với `user.password` trong DB; `newPassword` dài ít nhất 6 ký tự. Hash mật khẩu mới bằng `bcryptjs` và lưu lại.

### B. Cụm Trang Công khai (Public — Không cần Token)
1. **`GET /api/public/rooms`**
   * **Query tùy chọn:** `?minPrice=...&maxPrice=...&floor=...`
   * **Logic:** Dùng `Room.find(...)` chỉ lấy các phòng có `status: 'AVAILABLE'`.
2. **`GET /api/public/rooms/:id`**
   * **Logic:** Kiểm tra `mongoose.Types.ObjectId.isValid(id)`. Lấy chi tiết 1 phòng trống + trả kèm bảng đơn giá điện/nước/dịch vụ từ `config/pricing.js` để hiển thị minh bạch cho khách xem.

### C. Giao diện Frontend
* **`LoginPage.jsx`:** Form đăng nhập gọn đẹp (Ant Design Form). Sau khi đăng nhập thành công: nếu `role === 'ADMIN'` điều hướng `/admin/dashboard`, nếu `role === 'TENANT'` điều hướng `/tenant/my-room`.
* **`LandingPage.jsx`:**
  * Header có tên dãy trọ, nút "Đăng nhập".
  * Hero Banner giới thiệu dãy trọ, địa chỉ, hotline, tiện ích nổi bật.
  * Thanh lọc phòng trống theo tầng và khoảng giá.
  * Lưới thẻ (Card) hiển thị phòng trống: ảnh phòng (`images[0]`), số phòng, giá thuê, diện tích, sức chứa tối đa (vd: "Ở tối đa 3 người"), các tag tiện ích (`amenities`).
  * Bấm vào thẻ mở `RoomDetailModal` xem danh sách ảnh, mô tả nội thất, bảng giá điện nước và nút liên hệ chủ trọ.

---

## 3. Rule Chú ý Riêng cho AI của TV1
1. **Dựng khung an toàn cho đồng đội:** Trong `server.js`, chỉ cần import sẵn hoặc comment vị trí gắn route cho TV2, TV3, TV4 để khi họ nộp code bạn mở comment là chạy ngay, không bị crash khi file của họ chưa tồn tại.
2. **Bảo mật JWT & Mongoose:** Không bao giờ trả về trường `password` trong bất kỳ API nào (luôn dùng `.select('-password')`). Secret key đọc từ `.env` (`JWT_SECRET`).
3. **Upload ảnh dùng chung:** `upload.middleware.js` phải tự tạo thư mục `server/uploads` nếu chưa tồn tại (`fs.mkdirSync(..., { recursive: true })`) để tránh lỗi khi thành viên khác kéo code về máy mới.
4. **Phân quyền cứng ở Backend:** Không chỉ ẩn nút ở Frontend, mọi API quản trị phải đi qua `verifyToken` và `requireAdmin`.
5. **Deploy gọn nhẹ với MongoDB Atlas:** Vì đã dùng chung MongoDB Atlas từ ngày đầu, khi deploy Backend lên Render chỉ cần copy chuỗi `MONGODB_URI` dán vào biến môi trường, không cần import lại database.

---

## 4. Prompt mẫu để bắt đầu gửi cho AI
> "Tôi gửi bạn file `AI_RULES.md` (quy chuẩn chung) và `TASK_TV1_LEADER.md` (nhiệm vụ của tôi). Hãy giúp tôi thực hiện từng bước: Trước tiên hãy viết cấu trúc khung Backend gồm `src/config/db.js`, `src/config/pricing.js`, 6 file Mongoose Model trong `src/models/`, `auth.middleware.js`, `upload.middleware.js` và `server.js`. Sau khi xong nhớ giải thích ngắn luồng hoạt động."