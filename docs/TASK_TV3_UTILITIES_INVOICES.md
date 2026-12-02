# NHIỆM VỤ & RULE RIÊNG — THÀNH VIÊN 3 (ĐIỆN NƯỚC, HÓA ĐƠN & VIETQR)

**Phạm vi phụ trách:** Chốt chỉ số điện nước hàng tháng, tự động sinh hóa đơn (có tính dịch vụ theo số người ở ghép và lưu snapshot chi tiết), tích hợp **mã VietQR động**, xác nhận thanh toán, in hóa đơn PDF và gửi Email nhắc tiền phòng.
**Quy tắc vàng:** Đính kèm `AI_RULES.md` cùng file này khi làm việc với AI. Chỉ thao tác trên các file được liệt kê ở Mục 1.

---

## 1. Danh sách File bạn Được phép Tạo & Sửa

### Backend (`/server/`)
* `routes/utilityRoutes.js` & `controllers/utilityController.js`
* `routes/invoiceRoutes.js` & `controllers/invoiceController.js`
* `utils/email.util.js` (Cấu hình `nodemailer` gửi email hóa đơn).

### Frontend (`/client/src/`)
* `pages/admin/UtilitiesPage.jsx`
* `pages/admin/InvoicesPage.jsx`
* Các modal/component con đặt trong `components/billing/` (ví dụ: `InvoiceDetailModal.jsx` hiển thị phiếu thu + mã VietQR + nút In).

*(Lưu ý: KHÔNG sửa `server.js`, `App.jsx`, các file trong `server/models/`, `package.json`. Dùng model có sẵn, lấy đơn giá từ hợp đồng và cấu hình VietQR trong `server/.env`.)*

---

## 2. Chi tiết Chức năng & API cần xây dựng

### A. Chốt chỉ số Điện & Nước (`ADMIN` only)
1. **`GET /api/utilities?month=11&year=2026`**
   * **Logic thông minh:** Lấy danh sách TẤT CẢ các phòng đang có hợp đồng `ACTIVE`.
   * Với mỗi phòng:
     * Nếu tháng/năm đó đã có document trong `UtilityReading` $\rightarrow$ trả về bản ghi đó (`isRecorded: true`).
     * Nếu chưa chốt, lọc các kỳ trước của phòng rồi dùng `UtilityReading.findOne(...).sort({ year: -1, month: -1 })` để điền `newElectric` và `newWater` của kỳ gần nhất vào `oldElectric` và `oldWater` (`isRecorded: false`). Kỳ đầu chưa có số cũ trả mốc mặc định `0` để chủ trọ nhập tay.
2. **`POST /api/utilities`**
   * **Body:** `{ "roomId": "...", "month": 11, "year": 2026, "oldElectric": 120, "newElectric": 210, "oldWater": 30, "newWater": 38 }`
   * Khi gửi request có thể dùng `oldElectricity` và `newElectricity` thay cho `oldElectric` và `newElectric`. Nếu gửi cả hai tên cho một chỉ số, hai giá trị phải giống nhau. Phản hồi và model dùng `oldElectric` và `newElectric`.
   * Có thể nhập `oldElectric` và `oldWater` khi phòng chưa có bản ghi kỳ trước. Khi có lịch sử, server dùng chỉ số đã lưu làm mốc.
   * **Validate bắt buộc:**
     * `newElectric >= oldElectric` và `newWater >= oldWater`.
     * Không cho phép sửa chỉ số điện nước nếu `Invoice` của phòng đó trong cùng `(month, year)` đã ở trạng thái `PAID`.
   * Dùng `UtilityReading.findOneAndUpdate` với bộ khóa `{ roomId, month, year }`, `upsert: true` và `returnDocument: 'after'` để thêm hoặc cập nhật bản ghi.

### B. Tạo & Quản lý Hóa đơn (`ADMIN` only)
1. **`GET /api/invoices?month=11&year=2026&status=ALL|UNPAID|PAID`**
   * Dùng `.populate('roomId', 'roomNumber').populate('contractId')` để trả về danh sách hóa đơn kèm: `roomNumber`, thông tin Người đại diện (`isRepresentative: true`), số lượng thành viên đang ở, object `details` chi tiết điện/nước/dịch vụ, và link ảnh `vietqrUrl`.
2. **`POST /api/invoices/generate`**
   * **Body:** `{ "month": 11, "year": 2026 }` (có thể truyền thêm `contractId` nếu muốn sinh lẻ 1 phòng, nếu không truyền thì sinh hàng loạt cho tất cả hợp đồng `ACTIVE` đã chốt điện nước tháng đó).
   * **Công thức tính chuẩn & Lưu Snapshot:**
     * Lấy giá thuê, đơn giá điện, nước và các mức phí từ `Contract`.
     * Đếm số thành viên đang ở thực tế (`activeMembers`) là số phần tử có `status === 'ACTIVE'` trong `contract.tenants`.
     * `roomRent` lấy từ `contract.monthlyRent`.
     * `electricUsed = newElectric - oldElectric`. Nhân mức tiêu thụ với đơn giá điện để tính `electricAmount`.
     * `waterUsed = newWater - oldWater`. Nhân mức tiêu thụ với đơn giá nước để tính `waterAmount`.
     * `totalServiceFee` gồm Wi-Fi, tiền rác nhân số người đang ở, gửi xe và phí khác.
     * `totalAmount = roomRent + electricAmount + waterAmount + totalServiceFee`.
     * Lưu chỉ số, đơn giá và từng khoản thu trong `Invoice.details` tại thời điểm lập hóa đơn.
   * **Chống tạo trùng:** Tận dụng Compound Unique Index `{ roomId: 1, month: 1, year: 1 }` của Model `Invoice` (kiểm tra trước khi tạo và bắt mã lỗi `error.code === 11000`). Trả về số lượng hóa đơn vừa tạo mới + danh sách phòng chưa chốt điện nước nên chưa thể tạo.
3. **`GET /api/invoices/:id`**: Kiểm tra `ObjectId.isValid(id)`. Lấy chi tiết 1 hóa đơn đầy đủ để xem/in.
4. **`PUT /api/invoices/:id/pay`**: Xác nhận đã thu tiền $\rightarrow$ cập nhật `status: 'PAID'`, `paidAt: new Date()`. Nếu đã `PAID` rồi thì trả về lỗi `400`.
5. **`POST /api/invoices/:id/send-email`** (Tính năng điểm cộng)
   * Dùng `nodemailer` gửi email thông báo tiền phòng đến email của thành viên Người đại diện (`isRepresentative: true`) kèm bảng kê từ `invoice.details` và ảnh mã VietQR nhúng trong HTML email.

---

## 3. Tích hợp Mã VietQR Động (Tính năng ăn điểm demo)
* Không cần đăng ký tài khoản API ngân hàng phức tạp. Sinh trực tiếp đường dẫn ảnh công khai theo chuẩn VietQR:
  `https://img.vietqr.io/image/${BANK_ID}-${ACCOUNT_NO}-compact2.svg?amount=${totalAmount}&addInfo=${encodeURIComponent(addInfo)}&accountName=${encodeURIComponent(ACCOUNT_NAME)}`
* Ví dụ nội dung `addInfo`: `P201 T11 2026` (không dấu để app ngân hàng nào cũng đọc mượt).
* Đọc `VIETQR_BANK_ID`, `VIETQR_ACCOUNT_NO` và `VIETQR_ACCOUNT_NAME` từ `server/.env`.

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
1. **Chống trùng:** Dùng unique index theo phòng và kỳ. Khi lập hóa đơn lặp lại, trả số phòng đã có hóa đơn trong `existingCount`.
2. **Lưu Snapshot `details` trong `Invoice`:** Tuyệt đối lưu đầy đủ các khoản tiền và đơn giá tại thời điểm xuất hóa đơn vào object `details` thay vì chỉ tham chiếu `utilityReadingId`.
3. **Bảo vệ hóa đơn đã thanh toán:** Khi hóa đơn đã `PAID`, tuyệt đối không cho sửa số điện nước tháng đó hoặc sinh đè lại hóa đơn.
4. **Tính năng Email không làm sập app:** Nếu chưa cấu hình `.env` cho Gmail App Password hoặc mất mạng, API `send-email` phải bắt lỗi bằng `try/catch` và trả JSON lỗi lịch sự, không được làm crash server.
5. **Bàn giao tài liệu:** Gửi lại công thức tính, ảnh màn hình chốt điện nước + phiếu thu có mã QR cho TV1 đưa vào báo cáo.

---

## 6. Prompt mẫu để bắt đầu gửi cho AI
> "Tôi gửi bạn file `AI_RULES.md` và `TASK_TV3_UTILITIES_INVOICES.md`. Hãy làm từng phần: Trước tiên viết giúp tôi Backend cho cụm **Chốt chỉ số điện nước (`utilityRoutes.js`, `utilityController.js`)** dùng Mongoose, đảm bảo tự lấy chỉ số cũ của tháng trước bằng `.sort({ year: -1, month: -1 })` và kiểm tra số mới không nhỏ hơn số cũ. Sau đó giải thích ngắn luồng truy vấn."
