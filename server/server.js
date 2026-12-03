require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
  require('./models/user');
const app = express();

// 1. Kết nối MongoDB Atlas
connectDB();

// 2. Middleware cơ bản
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Phục vụ ảnh upload tĩnh (ảnh phòng & ảnh báo sự cố)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 3. Health Check Route
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'API Quản lý Dãy trọ đang hoạt động ổn định!',
    data: { timestamp: new Date().toISOString() },
  });
});

// =========================================================================
// 4. MOUNT ROUTES (Chỉ Nhóm trưởng mở comment khi merge nhánh của từng TV)
// =========================================================================
// TV1 (Auth & Public):
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/public', require('./routes/publicRoutes'));

// TV2 (Phòng, Khách thuê & Hợp đồng ở ghép):
app.use('/api/rooms', require('./routes/roomRoutes'));
app.use('/api/tenants', require('./routes/tenantRoutes'));
app.use('/api/contracts', require('./routes/contractRoutes'));

// TV3 (Điện nước & Hóa đơn):
app.use('/api/utilities', require('./routes/utilityRoutes'));
app.use('/api/invoices', require('./routes/invoiceRoutes'));

// TV4 (Cổng khách thuê, Báo sự cố & Dashboard):
app.use('/api/tenant-portal', require('./routes/tenantPortalRoutes'));
app.use('/api/tenant', require('./routes/tenantPortalRoutes'));
app.use('/api/maintenance', require('./routes/maintenanceRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));

// 5. Xử lý Route không tồn tại (404)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Không tìm thấy đường dẫn API: ${req.originalUrl}`,
  });
});
// 6. Global Error Handler (Bắt lỗi chung + lỗi trùng lặp MongoDB 11000)
app.use((err, req, res, next) => {
  console.error('Server Error:', err);

  if (err.code === 11000) {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu bị trùng lặp (vi phạm ràng buộc duy nhất).',
    });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join(', '),
    });
  }

  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Đã xảy ra lỗi hệ thống phía máy chủ.',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
