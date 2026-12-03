import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Card, Typography } from 'antd';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';
import TenantLayout from './layouts/TenantLayout';
import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import ForbiddenPage from './pages/ForbiddenPage';

import RoomsPage from './pages/admin/RoomsPage';
import TenantsPage from './pages/admin/TenantsPage';
import ContractsPage from './pages/admin/ContractsPage';

import UtilitiesPage from './pages/admin/UtilitiesPage';
import InvoicesPage from './pages/admin/InvoicesPage';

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

export default function App() {
  return (
    <Routes>
      {/* Công khai (TV1) */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      {/* Khu vực Chủ trọ (ADMIN) */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          {/* TV4 */}
          <Route path="dashboard" element={<PlaceholderPage title="Dashboard Tổng quan (TV4)" />} />
          <Route path="maintenance" element={<PlaceholderPage title="Quản lý Báo cáo Sự cố (TV4)" />} />
          {/* TV2 */}
          <Route path="rooms" element={<RoomsPage />} />
          <Route path="tenants" element={<TenantsPage />} />
          <Route path="contracts" element={<ContractsPage />} />
          {/* TV3 */}
          <Route path="utilities" element={<UtilitiesPage />} />
          <Route path="invoices" element={<InvoicesPage />} />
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