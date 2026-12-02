import React from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { Button, Card, Typography } from 'antd';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';
import TenantLayout from './layouts/TenantLayout';
import LoginPage from './pages/auth/LoginPage';
import ForbiddenPage from './pages/ForbiddenPage';

const { Title, Text } = Typography;

// Component giữ chỗ tạm cho các trang của TV2, TV3, TV4 trước khi ghép
function PlaceholderPage({ title }) {
  return (
    <Card>
      <Title level={4}>{title}</Title>
      <Text type="secondary">
        Đang chờ ghép giao diện chức năng từ thành viên phụ trách.
      </Text>
    </Card>
  );
}

// Trang chủ tạm trước khi triển khai F03 (Landing Page)
function PlaceholderHome() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-lg rounded-xl bg-white p-8 text-center shadow">
        <h1 className="mb-2 text-2xl font-bold text-slate-800">
          Hệ thống Quản lý Dãy trọ
        </h1>
        <p className="mb-6 text-slate-600">
          Trang chủ công khai (F03) đang chuẩn bị triển khai.
        </p>
        <Link to="/login">
          <Button type="primary" size="large">
            Đi tới Đăng nhập
          </Button>
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Công khai (TV1) */}
      <Route path="/" element={<PlaceholderHome />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      {/* Khu vực Chủ trọ (ADMIN) */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          {/* TV4 */}
          <Route path="dashboard" element={<PlaceholderPage title="Dashboard Tổng quan (TV4)" />} />
          <Route path="maintenance" element={<PlaceholderPage title="Quản lý Báo cáo Sự cố (TV4)" />} />
          {/* TV2 */}
          <Route path="rooms" element={<PlaceholderPage title="Quản lý Phòng (TV2)" />} />
          <Route path="tenants" element={<PlaceholderPage title="Quản lý Khách thuê (TV2)" />} />
          <Route path="contracts" element={<PlaceholderPage title="Quản lý Hợp đồng & Ở ghép (TV2)" />} />
          {/* TV3 */}
          <Route path="utilities" element={<PlaceholderPage title="Chốt Điện & Nước (TV3)" />} />
          <Route path="invoices" element={<PlaceholderPage title="Quản lý Hóa đơn & VietQR (TV3)" />} />
        </Route>
      </Route>

      {/* Khu vực Khách thuê (TENANT) */}
      <Route element={<ProtectedRoute allowedRoles={['TENANT']} />}>
        <Route path="/tenant" element={<TenantLayout />}>
          {/* TV4 */}
          <Route path="my-room" element={<PlaceholderPage title="Phòng của tôi (TV4)" />} />
          <Route path="my-invoices" element={<PlaceholderPage title="Hóa đơn & VietQR (TV4)" />} />
          <Route path="maintenance" element={<PlaceholderPage title="Báo cáo Sự cố (TV4)" />} />
        </Route>
      </Route>

      {/* Đường dẫn không tồn tại -> quay về trang chủ */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}