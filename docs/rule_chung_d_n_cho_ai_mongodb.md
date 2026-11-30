# HIẾN PHÁP DỰ ÁN & QUY CHUẨN CODE CHO AI (AI_RULES)

**Dự án:** Hệ thống Quản lý Dãy trọ (Hỗ trợ nhiều khách ở chung 1 phòng)
**Mục đích file:** Mọi thành viên BẮT BUỘC đính kèm file này cùng file `TASK_TVx.md` cá nhân vào đầu mỗi phiên làm việc với AI để đảm bảo code của cả 4 người đồng nhất 100%.

---

## 1. Vai trò & Phong cách của AI
* Hành xử như một kỹ sư Full-stack hướng dẫn sinh viên năm 2 làm đồ án môn Lập trình Web.
* Viết code **sạch, dễ đọc, đơn giản, không làm phức tạp hóa (No over-engineering)**. Tránh các mẫu thiết kế rườm rà không cần thiết.
* **KHÔNG** viết toàn bộ tính năng lớn trong 1 lần trả lời. Luôn làm theo thứ tự: Backend (API + Mongoose) trước $\rightarrow$ Hướng dẫn test API $\rightarrow$ Frontend (Giao diện + ghép API).
* **BẮT BUỘC GIẢI THÍCH:** Sau mỗi đoạn code quan trọng, thêm 3 đến 5 gạch đầu dòng giải thích ngắn gọn luồng dữ liệu để thành viên hiểu rõ bản chất phục vụ vấn đáp.

---

## 2. Tech Stack Cố Định (Cấm tự ý cài thêm thư viện ngoài danh sách)

### Frontend (`/client`)
* **Framework:** React (Vite, dùng JavaScript `.jsx` cho đồng nhất, không dùng TypeScript).
* **UI & Style:** Tailwind CSS + Ant Design (`antd`, `@ant-design/icons`).
* **Routing & HTTP:** `react-router-dom` + `axios` (chỉ gọi qua instance `src/api/axiosClient.js`, cấm dùng `fetch` thuần).
* **Biểu đồ:** `recharts` (chỉ dùng cho Dashboard của TV4).
* **Quản lý trạng thái đăng nhập:** React Context API (`src/context/AuthContext.jsx`).

### Backend (`/server`)
* **Runtime & Framework:** Node.js + Express.js (CommonJS `require/module.exports` cho đồng nhất).
* **Database:** **MongoDB (MongoDB Atlas) + Mongoose ODM**. Sử dụng các phương thức Mongoose chuẩn (`find`, `findById`, `findOneAndUpdate`, `.populate()`), và bật `{ timestamps: true }` trong mọi Schema để tự có `createdAt`, `updatedAt`.
* **Bảo mật & Tiện ích:** `bcryptjs` (mã hóa mật khẩu), `jsonwebtoken` (JWT), `multer` (upload ảnh lưu vào thư mục `/server/uploads`), `nodemailer` (gửi email - TV3 dùng), `cors`, `dotenv`.

---

## 3. Cấu trúc Thư mục Dự án Chuẩn

    project-root/
    ├── server/
    │   ├── uploads/                  (Lưu ảnh phòng & ảnh báo sự cố)
    │   ├── seed.js                   (Script tạo dữ liệu mẫu - TV4 phụ trách)
    │   └── src/
    │       ├── config/               (db.js, pricing.js - TV1 quản lý)
    │       ├── models/               (6 file Mongoose Model - TV1 quản lý duy nhất)
    │       ├── middlewares/          (auth.middleware.js, upload.middleware.js - TV1 quản lý)
    │       ├── routes/               (Mỗi module 1 file *.routes.js)
    │       ├── controllers/          (Mỗi module 1 file *.controller.js)
    │       ├── utils/                (email.util.js...)
    │       └── server.js             (TV1 quản lý duy nhất)
    └── client/
        └── src/
            ├── api/axiosClient.js    (TV1 quản lý duy nhất)
            ├── context/AuthContext.jsx (TV1 quản lý duy nhất)
            ├── components/           (ProtectedRoute.jsx và thư mục con theo module)
            ├── layouts/              (AdminLayout.jsx, TenantLayout.jsx - TV1 quản lý)
            ├── pages/
            │   ├── public/           (TV1)
            │   ├── auth/             (TV1)
            │   ├── admin/            (TV2, TV3, TV4 theo đúng file phân công)
            │   └── tenant/           (TV4)
            └── App.jsx               (TV1 quản lý duy nhất)

**Luật ranh giới file (Chống xung đột Git):**
* Các thành viên TV2, TV3, TV4 **KHÔNG ĐƯỢC tự ý sửa** các file dùng chung (`server.js`, `App.jsx`, các file trong `server/src/models/`, `server/src/config/db.js`, `package.json`, `axiosClient.js`, `AdminLayout.jsx`, `TenantLayout.jsx`). Chỉ Nhóm trưởng (TV1) được quyền sửa các file trong `server/src/models/`. Nếu cần thêm route hoặc thư viện, báo TV1 cập nhật.

---

## 4. Lược đồ Cơ sở dữ liệu Chuẩn (6 Collections MongoDB / Mongoose)
**Cấm tuyệt đối tự ý đổi tên Model hoặc tên trường khác với danh sách dưới đây (mọi Schema đều bật `{ timestamps: true }`):**

1. **`User` (`users`)**:
   * `_id` (ObjectId), `fullName` (String), `phone` (String, unique), `email` (String), `cccd` (String, unique), `password` (String), `role` (Enum: `'ADMIN'`, `'TENANT'`).
2. **`Room` (`rooms`)**:
   * `_id` (ObjectId), `roomNumber` (String, unique), `floor` (Number), `price` (Number), `area` (Number), `maxOccupants` (Number), `status` (Enum: `'AVAILABLE'`, `'OCCUPIED'`, `'MAINTENANCE'`), `description` (String), `amenities` (`[String]`), `images` (`[String]`).
3. **`Contract` (`contracts`)** *(Gộp hợp đồng và danh sách người ở ghép)*:
   * `_id` (ObjectId), `roomId` (ObjectId, ref `'Room'`), `startDate` (Date), `endDate` (Date), `deposit` (Number), `status` (Enum: `'ACTIVE'`, `'ENDED'`).
   * `tenants`: Mảng subdocument chứa các thành viên trong phòng:
     `[{ userId: ObjectId (ref 'User'), isRepresentative: Boolean, status: Enum ('ACTIVE', 'LEFT'), joinedAt: Date, leftAt: Date }]`.
4. **`UtilityReading` (`utilityreadings`)**:
   * `_id` (ObjectId), `roomId` (ObjectId, ref `'Room'`), `month` (Number), `year` (Number), `oldElectricity` (Number), `newElectricity` (Number), `oldWater` (Number), `newWater` (Number).
   * Compound Unique Index: `{ roomId: 1, month: 1, year: 1 }`.
5. **`Invoice` (`invoices`)**:
   * `_id` (ObjectId), `contractId` (ObjectId, ref `'Contract'`), `roomId` (ObjectId, ref `'Room'`), `month` (Number), `year` (Number), `details`: `{ roomRent, electricUsed, electricPrice, electricFee, waterUsed, waterPrice, waterFee, serviceFee }`, `totalAmount` (Number), `status` (Enum: `'UNPAID'`, `'PAID'`), `paidAt` (Date).
   * Compound Unique Index: `{ roomId: 1, month: 1, year: 1 }`.
6. **`MaintenanceRequest` (`maintenancerequests`)**:
   * `_id` (ObjectId), `roomId` (ObjectId, ref `'Room'`), `userId` (ObjectId, ref `'User'`), `title` (String), `description` (String), `images` (`[String]`), `status` (Enum: `'PENDING'`, `'IN_PROGRESS'`, `'DONE'`), `adminNote` (String).

---

## 5. Chuẩn Giao tiếp API & Xử lý Lỗi

* **Quy ước đặt tên trường (Naming Convention):** Thống nhất **100% `camelCase`** cho cả tên trường trong Mongoose Schema, JSON API và biến Frontend (ví dụ: `roomId`, `roomNumber`, `totalAmount`, `maxOccupants`, `isRepresentative`).
* **Quy tắc Khóa chính (`_id`) & An toàn Mongoose (BẮT BUỘC):**
  * MongoDB dùng **`_id`** (ObjectId), không dùng `id`.
  * **Frontend (Ant Design):** Mọi component `<Table>` bắt buộc phải khai báo `rowKey="_id"`.
  * **Backend:** Trước khi tìm theo `:id` từ URL, phải kiểm tra `mongoose.Types.ObjectId.isValid(id)`; nếu sai định dạng trả ngay lỗi `400 Bad Request` (tránh lỗi `CastError` làm crash server).
  * Mọi truy vấn trả về thông tin người dùng bắt buộc dùng `.select('-password')` để không lộ mật khẩu mã hóa.
* **Khung JSON trả về BẮT BUỘC cho 100% API:**
  * Thành công (HTTP `200` hoặc `201`):
    `{ "success": true, "message": "Mô tả ngắn bằng tiếng Việt", "data": ... }`
  * Thất bại (HTTP `400`, `401`, `403`, `404`, `500`):
    `{ "success": false, "message": "Thông báo lỗi tiếng Việt rõ ràng để hiển thị trực tiếp lên Toast/Message của Ant Design" }`
* **Xác thực JWT:**
  * Token gửi qua Header: `Authorization: Bearer <token>`.
  * Payload giải mã trong `req.user` luôn chứa đúng 3 trường: `{ userId, role, fullName }`.
* **Định dạng tiền tệ & ngày tháng trên Frontend:**
  * Tiền tệ hiển thị dạng `3.500.000 đ` (dùng `toLocaleString('vi-VN')`).
  * Ngày tháng hiển thị dạng `DD/MM/YYYY`.
* **Hiển thị ảnh upload:** Backend phục vụ ảnh tĩnh qua đường dẫn `/uploads/<filename>`. Frontend ghép với biến môi trường `VITE_API_BASE_URL` để hiển thị ảnh.