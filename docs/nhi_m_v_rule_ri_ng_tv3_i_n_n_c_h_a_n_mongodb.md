# NHIỆM VỤ & RULE RIÊNG — THÀNH VIÊN 3 (ĐIỆN NƯỚC, HÓA ĐƠN & VIETQR)

**Phạm vi phụ trách:** Chốt chỉ số điện nước hàng tháng, tự động sinh hóa đơn (có tính dịch vụ theo số người ở ghép và lưu snapshot chi tiết), tích hợp **mã VietQR động**, xác nhận thanh toán, in hóa đơn PDF và gửi Email nhắc tiền phòng.
**Quy tắc vàng:** Đính kèm `AI_RULES.md` cùng file này khi làm việc với AI. Chỉ thao tác trên các file được liệt kê ở Mục 1.

---

## 1. Danh sách File bạn Được phép Tạo & Sửa

### Backend (`/server/src/`)
* `routes/utility.routes.js` & `controllers/utility.controller.js`
* `routes/invoice.routes.js` & `controllers/invoice.controller.js`
* `utils/email.util.js` (Cấu hình `nodemailer` gửi email hóa đơn).

### Frontend (`/client/src/`)
* `pages/admin/UtilitiesPage.jsx`
* `pages/admin/InvoicesPage.jsx`
* Các modal/component con đặt trong `components/billing/` (ví dụ: `InvoiceDetailModal.jsx` hiển thị phiếu thu + mã VietQR + nút In).

*(Lưu ý: KHÔNG sửa `server.js`, `App.jsx`, các file trong `server/src/models/`, `package.json`. Import sẵn các Model trong `src/models/` và dùng đơn giá & thông tin ngân hàng trong `src/config/pricing.js` do TV1 tạo).*

---

## 2. Chi tiết Chức năng & API cần xây dựng

### A. Chốt chỉ số Điện & Nước (`ADMIN` only)
1. **`GET /api/utilities?month=11&year=2026`**
   * **Logic thông minh:** Lấy danh sách TẤT CẢ các phòng đang có hợp đồng `ACTIVE`.
   * Với mỗi phòng:
     * Nếu tháng/năm đó đã có document trong `UtilityReading` $\rightarrow$ trả về bản ghi đó (`isRecorded: true`).
     * Nếu chưa chốt $\rightarrow$ tìm chỉ số tháng gần nhất trước đó bằng `UtilityReading.findOne({ roomId }).sort({ year: -1, month: -1 })` để điền sẵn `newElectricity` và `newWater` cũ vào `oldElectricity` và `oldWater` (`isRecorded: false`). Nếu là tháng đầu tiên chưa từng có dữ liệu thì trả về `0` để chủ trọ nhập tay.
2. **`POST /api/utilities`**
   * **Body:** `{ "roomId": "...", "month": 11, "year": 2026, "oldElectricity": 120, "newElectricity": 210, "oldWater": 30, "newWater": 38 }`
   * **Validate bắt buộc:**
     * `newElectricity >= oldElectricity` và `newWater >= oldWater`.
     * Không cho phép sửa chỉ số điện nước nếu `Invoice` của phòng đó trong cùng `(month, year)` đã ở trạng thái `PAID`.
   * Dùng `UtilityReading.findOneAndUpdate({ roomId, month, year }, { oldElectricity, newElectricity, oldWater, newWater }, { upsert: true, new: true })` (dựa trên Compound Unique Index `{ roomId: 1, month: 1, year: 1 }` đã khai báo trong Model) để vừa thêm mới vừa cập nhật gọn gàng.

### B. Tạo & Quản lý Hóa đơn (`ADMIN` only)
1. **`GET /api/invoices?month=11&year=2026&status=ALL|UNPAID|PAID`**
   * Dùng `.populate('roomId', 'roomNumber').populate('contractId')` để trả về danh sách hóa đơn kèm: `roomNumber`, thông tin Người đại diện (`isRepresentative: true`), số lượng thành viên đang ở, object `details` chi tiết điện/nước/dịch vụ, và link ảnh `vietqrUrl`.
2. **`POST /api/invoices/generate`**
   * **Body:** `{ "month": 11, "year": 2026 }` (có thể truyền thêm `contractId` nếu muốn sinh lẻ 1 phòng, nếu không truyền thì sinh hàng loạt cho tất cả hợp đồng `ACTIVE` đã chốt điện nước tháng đó).
   * **Công thức tính chuẩn & Lưu Snapshot:**
     * Lấy đơn giá từ `src/config/pricing.js` (vd: điện `3500`, nước `20000`, wifi `100000`/phòng, rác `30000`/người).
     * Đếm số thành viên đang ở thực tế (`activeMembers`) là số phần tử có `status === 'ACTIVE'` trong `contract.tenants`.
     * `roomRent` = `room.price`.
     * `electricUsed` = `newElectricity - oldElectricity`; `electricFee` = `electricUsed * ELECTRICITY_PRICE`.
     * `waterUsed` = `newWater - oldWater`; `waterFee` = `waterUsed * WATER_PRICE`.
     * `serviceFee` = `WIFI_FEE + (TRASH_FEE_PER_PERSON * activeMembers)`.
     * `totalAmount` = `roomRent + electricFee + waterFee + serviceFee`.
     * **Lưu kèm object `details`** (`{ roomRent, electricUsed, electricPrice, electricFee, waterUsed, waterPrice, waterFee, serviceFee }`) ngay bên trong document `Invoice` để lịch sử hóa đơn không bị sai lệch nếu tháng sau chủ trọ thay đổi giá điện/nước/phòng.
   * **Chống tạo trùng:** Tận dụng Compound Unique Index `{ roomId: 1, month: 1, year: 1 }` của Model `Invoice` (kiểm tra trước khi tạo và bắt mã lỗi `error.code === 11000`). Trả về số lượng hóa đơn vừa tạo mới + danh sách phòng chưa chốt điện nước nên chưa thể tạo.
3. **`GET /api/invoices/:id`**: Kiểm tra `ObjectId.isValid(id)`. Lấy chi tiết 1 hóa đơn đầy đủ để xem/in.
4. **`PUT /api/invoices/:id/pay`**: Xác nhận đã thu tiền $\rightarrow$ cập nhật `status: 'PAID'`, `paidAt: new Date()`. Nếu đã `PAID` rồi thì trả về lỗi `400`.
5. **`POST /api/invoices/:id/send-email`** (Tính năng điểm cộng)
   * Dùng `nodemailer` gửi email thông báo tiền phòng đến email của thành viên Người đại diện (`isRepresentative: true`) kèm bảng kê từ `invoice.details` và ảnh mã VietQR nhúng trong HTML email.

---

## 3. Tích hợp Mã VietQR Động (Tính năng ăn điểm demo)
* Không cần đăng ký tài khoản API ngân hàng phức tạp. Sinh trực tiếp đường dẫn ảnh công khai theo chuẩn VietQR:
  `https://img.vietqr.io/image/${BANK_ID}-${ACCOUNT_NO}-compact2.png?amount=${totalAmount}&addInfo=${encodeURIComponent(addInfo)}&accountName=${encodeURIComponent(ACCOUNT_NAME)}`
* Ví dụ nội dung `addInfo`: `P201 T11 2026` (không dấu để app ngân hàng nào cũng đọc mượt).
* Lấy `BANK_ID`, `ACCOUNT_NO`, `ACCOUNT_NAME` từ file `src/config/pricing.js` (có thể điền số tài khoản thật của 1 bạn trong nhóm để thầy mở app ngân hàng quét thử kiểm tra đúng số tiền lúc bảo vệ!).

---

## 4. Giao diện Frontend (`pages/admin/`)
* **`UtilitiesPage.jsx`:**
  * Bộ chọn Tháng/Năm (Ant Design `DatePicker picker="month"`).
  * Bảng nhập liệu trực tiếp (`rowKey="roomId"` hoặc `rowKey="_id"`): hiển thị Số phòng, Điện cũ, ô nhập Điện mới, Số điện tiêu thụ (tự tính ngay khi gõ), Nước cũ, ô nhập Nước mới, Số nước tiêu thụ, và nút Lưu. Cảnh báo đỏ ngay nếu nhập số mới nhỏ hơn số cũ.
* **`InvoicesPage.jsx`:**
  * Bộ chọn Tháng/Năm, bộ lọc trạng thái, nút nổi bật **"Tạo hóa đơn tháng tự động"**.
  * Bảng hóa đơn (`rowKey="_id"`) hiển thị rõ từng khoản tiền và Tổng tiền in đậm.
  * Các nút thao tác: **Xem & QR** (mở `InvoiceDetailModal`), **Xác nhận đã thu** (chỉ hiện khi `UNPAID`), **Gửi Email**.
* **`InvoiceDetailModal.jsx`:**
  * Trình bày giống 1 tờ phiếu thu chuyên nghiệp: tiêu đề dãy trọ, bảng kê tiền phòng/điện/nước/dịch vụ lấy từ `invoice.details`, tổng cộng, và **ảnh mã VietQR lớn** bên cạnh.
  * Có nút **"In / Xuất PDF"** (dùng `window.print()` kết hợp CSS `@media print` ẩn phần thừa, cực nhẹ và không bị lỗi font tiếng Việt như thư viện `jsPDF`).

---

## 5. Rule Chú ý Riêng cho AI của TV3
1. **Bắt lỗi trùng lặp MongoDB (`error.code === 11000`):** Trong `try/catch` của các API tạo bản ghi điện nước và hóa đơn, luôn kiểm tra `if (error.code === 11000)` để trả về HTTP `400` với thông báo tiếng Việt: *"Phòng này đã được chốt số/tạo hóa đơn cho tháng này rồi"*.
2. **Lưu Snapshot `details` trong `Invoice`:** Tuyệt đối lưu đầy đủ các khoản tiền và đơn giá tại thời điểm xuất hóa đơn vào object `details` thay vì chỉ tham chiếu `utilityReadingId`.
3. **Bảo vệ hóa đơn đã thanh toán:** Khi hóa đơn đã `PAID`, tuyệt đối không cho sửa số điện nước tháng đó hoặc sinh đè lại hóa đơn.
4. **Tính năng Email không làm sập app:** Nếu chưa cấu hình `.env` cho Gmail App Password hoặc mất mạng, API `send-email` phải bắt lỗi bằng `try/catch` và trả JSON lỗi lịch sự, không được làm crash server.
5. **Bàn giao tài liệu:** Gửi lại công thức tính, ảnh màn hình chốt điện nước + phiếu thu có mã QR cho TV1 đưa vào báo cáo.

---

## 6. Prompt mẫu để bắt đầu gửi cho AI
> "Tôi gửi bạn file `AI_RULES.md` và `TASK_TV3_UTILITIES_INVOICES.md`. Hãy làm từng phần: Trước tiên viết giúp tôi Backend cho cụm **Chốt chỉ số điện nước (`utility.routes.js`, `utility.controller.js`)** dùng Mongoose, đảm bảo tự lấy chỉ số cũ của tháng trước bằng `.sort({ year: -1, month: -1 })` và kiểm tra số mới không nhỏ hơn số cũ. Sau đó giải thích ngắn luồng truy vấn."