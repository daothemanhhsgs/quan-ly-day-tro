# Hệ thống Quản lý Dãy trọ (MERN Stack)

Dự án môn học Lập trình Web — Nhóm 4 thành viên.

## Tech Stack
- **Frontend:** React (Vite) + Tailwind CSS + Ant Design + Axios + Recharts
- **Backend:** Node.js + Express + Mongoose
- **Database:** MongoDB Atlas

## Cấu trúc thư mục
```text
├── docs/              # Đặt file AI_RULES.md và 4 file TASK_TVx.md vào đây
├── server/            # Backend API (Node.js + Express + Mongoose)
│   ├── config/        # Kết nối MongoDB
│   ├── middleware/    # JWT Auth & Validate ObjectId
│   ├── models/        # 6 Mongoose Models (KHÓA CỨNG - Chỉ Nhóm trưởng sửa)
│   ├── controllers/   # Logic xử lý API
│   ├── routes/        # Khai báo Endpoint
│   └── uploads/       # Ảnh phòng & ảnh báo sự cố
└── client/            # Frontend SPA (React + Vite)
    └── src/
        ├── api/       # axiosClient.js (đã gắn JWT Interceptor)
        ├── context/   # AuthContext.jsx
        ├── components/
        └── pages/     # public/, admin/, tenant/
```

## Hướng dẫn cài đặt & chạy local (Dành cho các thành viên)

### 1. Clone repo và chuyển sang nhánh `dev`
```bash
git clone <LINK_REPO_GITHUB>
cd quan-ly-day-tro
git checkout dev
git checkout -b feature/<ten-chuc-nang-cua-ban>
```

### 2. Chạy Backend (`server`)
```bash
cd server
npm install
# Tạo file .env từ .env.example và dán thông tin Nhóm trưởng gửi
npm run dev
```
Server chạy tại: `http://localhost:5000` (kiểm tra nhanh bằng trình duyệt: `http://localhost:5000/api/health`).

### 3. Chạy Frontend (`client`)
Mở terminal mới:
```bash
cd client
npm install
# Tạo file .env từ .env.example
npm run dev
```
Web chạy tại: `http://localhost:5173`.

## Quy tắc Git bắt buộc
1. **Không push trực tiếp lên `main` hoặc `dev`.**
2. Luôn tạo nhánh mới từ `dev`: `git checkout -b feature/tv2-rooms`.
3. Không sửa các file dùng chung (`server/models/*`, `server/server.js`, `client/src/App.jsx`, `package.json`) nếu chưa báo Nhóm trưởng.
4. Khi làm xong, push nhánh lên GitHub và tạo **Pull Request (PR)** vào nhánh `dev` để Nhóm trưởng review & merge.
