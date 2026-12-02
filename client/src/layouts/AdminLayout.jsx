import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Menu, Button, Space, Typography, message } from 'antd';
import {
  DashboardOutlined,
  HomeOutlined,
  TeamOutlined,
  FileTextOutlined,
  ThunderboltOutlined,
  DollarOutlined,
  ToolOutlined,
  KeyOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import ChangePasswordModal from '../components/ChangePasswordModal';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

const adminMenuItems = [
  { key: '/admin/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: '/admin/rooms', icon: <HomeOutlined />, label: 'Quản lý Phòng' },
  { key: '/admin/tenants', icon: <TeamOutlined />, label: 'Quản lý Khách thuê' },
  { key: '/admin/contracts', icon: <FileTextOutlined />, label: 'Hợp đồng & Ở ghép' },
  { key: '/admin/utilities', icon: <ThunderboltOutlined />, label: 'Chốt Điện & Nước' },
  { key: '/admin/invoices', icon: <DollarOutlined />, label: 'Hóa đơn & VietQR' },
  { key: '/admin/maintenance', icon: <ToolOutlined />, label: 'Báo cáo Sự cố' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [openPassModal, setOpenPassModal] = useState(false);

  const handleLogout = () => {
    logout();
    message.info('Đã đăng xuất.');
    navigate('/', { replace: true });
  };

  return (
    <Layout className="min-h-screen">
      <Sider breakpoint="lg" collapsedWidth="0" width={240}>
        <div className="border-b border-slate-700 p-4 text-center">
          <div className="text-base font-bold text-white">QUẢN LÝ DÃY TRỌ</div>
          <div className="text-xs text-slate-400">Cổng Chủ Trọ (Admin)</div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={adminMenuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout>
        <Header className="flex items-center justify-between !bg-white px-6 shadow-sm">
          <Text>
            Xin chào, <Text strong>{user?.fullName || user?.email}</Text>
          </Text>
          <Space>
            <Button
              icon={<KeyOutlined />}
              onClick={() => setOpenPassModal(true)}
            >
              Đổi mật khẩu
            </Button>
            <Button
              danger
              icon={<LogoutOutlined />}
              onClick={handleLogout}
            >
              Đăng xuất
            </Button>
          </Space>
        </Header>

        <Content className="bg-slate-100 p-6">
          <Outlet />
        </Content>
      </Layout>

      <ChangePasswordModal
        open={openPassModal}
        onClose={() => setOpenPassModal(false)}
      />
    </Layout>
  );
}