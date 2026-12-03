# NHIỆM VỤ & RULE RIÊNG — THÀNH VIÊN 2 (PHÒNG, KHÁCH THUÊ & HỢP ĐỒNG Ở GHÉP)

**Phạm vi phụ trách:** Toàn bộ nghiệp vụ quản lý Phòng, Hồ sơ Khách thuê và Hợp đồng hỗ trợ **nhiều khách ở chung 1 phòng**.
**Quy tắc vàng:** Đính kèm `AI_RULES.md` cùng file này khi làm việc với AI. Chỉ thao tác trên các file được liệt kê ở Mục 1.

---

## 1. Danh sách File bạn Được phép Tạo & Sửa

### Backend (`/server/`)
* `routes/roomRoutes.js` & `controllers/roomController.js`
* `routes/tenantRoutes.js` & `controllers/tenantController.js`
* `routes/contractRoutes.js` & `controllers/contractController.js`

### Frontend (`/client/src/`)
* `pages/admin/RoomsPage.jsx`
* `pages/admin/TenantsPage.jsx`
* `pages/admin/ContractsPage.jsx`
* Các modal/component con đặt trong thư mục `components/admin-core/` (ví dụ: `RoomFormModal.jsx`, `ContractFormModal.jsx`, `ContractMembersModal.jsx`).

*(Lưu ý: `server.js`, `App.jsx`, các file trong `server/models/` và `package.json` do nhóm trưởng quản lý. Dùng model có sẵn, `verifyToken`, `authorizeRoles('ADMIN')` và `axiosClient` của repo.)*

---

## 2. Chi tiết Chức năng & API cần xây dựng

### A. Quản lý Phòng (`ADMIN` only)
1. **`GET /api/rooms`** (Hỗ trợ lọc `?status=...&floor=...&search=...`)
   * **Yêu cầu đặc biệt:** Trả kèm trường tính toán `currentOccupants` (đếm số thành viên có `status === 'ACTIVE'` trong mảng `tenants` của hợp đồng `ACTIVE` thuộc phòng đó) để Frontend hiển thị dạng `2/3 người`.
   * `GET /api/rooms/:id` trả chi tiết phòng, kèm `currentOccupants`. ID sai định dạng trả `400`. ID hợp lệ chưa tồn tại trả `404`.
2. **`POST /api/rooms`** (Dùng trường `images` để tải tối đa 5 ảnh)
   * Thêm phòng mới. Lưu trực tiếp mảng `amenities` (vd: `["Điều hòa", "Nóng lạnh", "Tủ lạnh"]`) và mảng `images` (vd: `["/uploads/p101_1.jpg"]`).
   * Validate: `roomNumber` không trùng (bắt lỗi `error.code === 11000`), `monthlyRent > 0`, `maxOccupants >= 1`. API nhận thêm `price` như tên tương thích của `monthlyRent`.
3. **`PUT /api/rooms/:id`** (Kiểm tra `ObjectId.isValid(id)`)
   * Sửa thông tin phòng. Nếu không upload ảnh mới thì giữ nguyên mảng `images` cũ.
   * Validate: Không cho giảm `maxOccupants` xuống nhỏ hơn số người đang ở thực tế (`currentOccupants`).
4. **`DELETE /api/rooms/:id`**
   * **Chặn xóa:** Kiểm tra `Contract.exists({ roomId: id, status: 'ACTIVE' })` (hoặc đã từng có hợp đồng gắn với phòng đó); nếu có, trả về lỗi `400` với thông báo rõ ràng (gợi ý chuyển sang `MAINTENANCE` thay vì xóa).

### B. Quản lý Khách thuê (`ADMIN` only)
1. **`GET /api/tenants`** (Hỗ trợ lọc `?search=...` theo `fullName`/`phone`/`cccd`, hoặc `?availableOnly=true` để chỉ lấy các khách hiện **chưa ở phòng nào** phục vụ dropdown chọn người khi tạo hợp đồng/thêm người ở ghép).
   * Dùng `User.find({ role: 'TENANT' }).select('-password')` và gắn kèm thông tin phòng đang ở hiện tại (nếu có).
2. **`POST /api/tenants`**
   * Tạo hồ sơ khách mới: `fullName`, `phone`, `email`, `cccd`.
   * Tự động đặt `role: 'TENANT'` và mã hóa mật khẩu mặc định là `123456` bằng `bcryptjs`.
   * Validate: `phone` và `cccd` không được trùng (bắt lỗi `error.code === 11000`).
3. **`PUT /api/tenants/:id`**: Cập nhật thông tin cá nhân khách thuê.
4. **`PUT /api/tenants/:id/reset-password`**: Reset mật khẩu khách về `123456` (đã hash).
5. **`DELETE /api/tenants/:id`**: Xóa hồ sơ chưa có dữ liệu liên quan. Khách còn hợp đồng hiệu lực hoặc đã có lịch sử sử dụng được bảo vệ và API trả `400`.

### C. Quản lý Hợp đồng & Thành viên ở ghép (`ADMIN` only — Trọng tâm)
Mảng thành viên ở ghép được nhúng trực tiếp bên trong từng document `Contract` theo đúng cấu trúc:

    tenants: [
      {
        userId: ObjectId,          // ref: 'User'
        isRepresentative: Boolean, // true = người đại diện nhận thông báo chính
        status: 'ACTIVE' | 'LEFT', // ACTIVE = đang ở, LEFT = đã chuyển đi
        joinedAt: Date,
        leftAt: Date               // null nếu đang ở
      }
    ]

1. **`GET /api/contracts`** (Hỗ trợ lọc `?status=ACTIVE|ENDED`)
   * Trả kèm phòng với `roomNumber`, `floor`, `monthlyRent`, `maxOccupants` và thông tin công khai của các thành viên.
   * Trả kèm `currentOccupants` (số phần tử có `status === 'ACTIVE'` trong `tenants`).
   * `GET /api/contracts/:id` trả chi tiết hợp đồng, kèm phòng và thành viên. ID sai định dạng trả `400`. ID hợp lệ chưa tồn tại trả `404`.
2. **`POST /api/contracts`**
   * **Body:** `{ "roomId": "...", "representativeId": "...", "memberIds": ["...", "..."], "startDate": "2026-11-01", "endDate": "2027-11-01", "deposit": 3000000 }` (`memberIds` là mảng tùy chọn các bạn ở cùng ngay từ đầu).
   * **Logic bắt buộc:**
     1. Kiểm tra phòng phải đang `status === 'AVAILABLE'`.
     2. Tổng số người (Người đại diện + `memberIds`, loại trùng) phải $\le$ `room.maxOccupants`.
     3. Kiểm tra không ai trong danh sách này đang nằm trong một hợp đồng `ACTIVE` khác (`Contract.exists({ status: 'ACTIVE', tenants: { $elemMatch: { userId: { $in: allUserIds }, status: 'ACTIVE' } } })`).
     4. Tạo document `Contract` với `status: 'ACTIVE'` và mảng `tenants` gồm Người đại diện (`isRepresentative: true`, `status: 'ACTIVE'`) cùng các thành viên khác (`isRepresentative: false`, `status: 'ACTIVE'`).
     5. Cập nhật `Room.findByIdAndUpdate(roomId, { status: 'OCCUPIED' })`.
3. **`GET /api/contracts/:id/members`**: Lấy danh sách mảng `tenants` (đã `.populate('tenants.userId', 'fullName phone cccd email')`) của hợp đồng.
4. **`POST /api/contracts/:id/members`** (Thêm người ở ghép giữa chừng)
   * **Body:** `{ "userId": "...", "joinedAt": "2026-11-15" }`
   * **Validate:** Hợp đồng phải đang `ACTIVE`; khách này chưa ở phòng `ACTIVE` nào khác; số phần tử có `status === 'ACTIVE'` trong `contract.tenants` phải nhỏ hơn `room.maxOccupants`.
   * Nếu hợp lệ, thêm thành viên vào hợp đồng và trả `200`.
5. **`PUT /api/contracts/:id/members/:userId/leave`** (Ghi nhận 1 thành viên chuyển đi)
   * **Validate:** Nếu `userId` đang có `isRepresentative: true`, trả về lỗi `400`: *"Không thể cho người đại diện rời phòng. Hãy chuyển quyền đại diện hoặc thanh lý hợp đồng."*
   * Nếu hợp lệ: Cập nhật `status` của phần tử đó trong mảng `tenants` thành `'LEFT'` và ghi `leftAt: new Date()` (không ảnh hưởng đến hợp đồng của những người còn lại).
6. **`PUT /api/contracts/:id/change-representative`** (Tùy chọn nâng cao — rất dễ làm)
   * Chuyển `isRepresentative: false` ở người cũ và `isRepresentative: true` sang 1 thành viên `ACTIVE` khác trong cùng mảng `tenants`.
7. **`PUT /api/contracts/:id/terminate`** (Thanh lý hợp đồng)
   * **Logic:** Đổi `contract.status = 'ENDED'`, cập nhật tất cả thành viên đang `status === 'ACTIVE'` trong `tenants` sang `status = 'LEFT'` và `leftAt = new Date()`, rồi cập nhật `Room` về `status: 'AVAILABLE'`.

---

## 3. Giao diện Frontend (`pages/admin/`)
* **`RoomsPage.jsx`:** Bảng danh sách phòng (`rowKey="_id"`), bộ lọc tầng/trạng thái, Tag màu cho trạng thái, cột hiển thị `currentOccupants / maxOccupants`, Modal thêm/sửa phòng có nhập tiện ích (`amenities`) và xem trước ảnh upload.
* **`TenantsPage.jsx`:** Bảng khách thuê (`rowKey="_id"`), ô tìm kiếm nhanh, Modal thêm/sửa, nút "Reset MK" có hộp thoại xác nhận (`Popconfirm`).
* **`ContractsPage.jsx`:** Bảng hợp đồng (`rowKey="_id"`), nút "Tạo hợp đồng mới" (chọn phòng trống + chọn người đại diện + chọn nhiều người ở ghép bằng `Select mode="multiple"`), nút **"Quản lý thành viên"** mở Modal xem danh sách người trong phòng, thêm người ở ghép hoặc bấm "Chuyển đi", và nút "Thanh lý hợp đồng".

---

## 4. Rule Chú ý Riêng cho AI của TV2
1. **Giữ đồng bộ trạng thái `Contract` và `Room`:** Khi tạo hợp đồng hoặc thanh lý hợp đồng, phải cập nhật chính xác cả document `Contract` và trạng thái `Room` (có thể dùng `mongoose.startSession()` nếu muốn chạy Transaction trên MongoDB Atlas).
2. **Không bao giờ xóa cứng phần tử thành viên** khỏi mảng `tenants` khi khách chuyển đi — chỉ đổi `status` thành `'LEFT'` và điền `leftAt` để giữ lịch sử lưu trú.
3. **Upload ảnh trên Frontend:** Khi gửi dữ liệu có file ảnh cho API phòng, phải đóng gói bằng `FormData` và set header `'Content-Type': 'multipart/form-data'`.
4. **Bàn giao tài liệu:** Sau khi chạy xong, chụp ảnh màn hình 3 trang + kết quả test Postman và ghi chú 5 dòng luồng xử lý ở ghép gửi TV1 đưa vào báo cáo.

---

## 5. Prompt mẫu để bắt đầu gửi cho AI
> "Tôi gửi bạn file `AI_RULES.md` và `TASK_TV2_ROOMS_CONTRACTS.md`. Hãy làm từng cụm nhỏ cho tôi dễ hiểu và test: Bắt đầu với Backend cho cụm **Quản lý Phòng (`roomRoutes.js`, `roomController.js`)** bằng Mongoose, nhớ tính kèm `currentOccupants` từ `Contract` và hướng dẫn tôi test bằng Postman."
