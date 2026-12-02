import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Menu, Button, Space, Typography, message } from 'antd';
import {
  HomeOutlined,
  DollarOutlined,
  ToolOutlined,
  KeyOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import ChangePasswordModal from '../components/ChangePasswordModal';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

const tenantMenuItems = [
  { key: '/tenant/my-room', icon: <HomeOutlined />, label: 'Phòng của tôi' },
  { key: '/tenant/my-invoices', icon: <DollarOutlined />, label: 'Hóa đơn & VietQR' },
  { key: '/tenant/maintenance', icon: <ToolOutlined />, label: 'Báo cáo Sự cố' },
];

export default function TenantLayout() {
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
      <Sider breakpoint="lg" collapsedWidth="0" width={230} theme="light" className="border-r">
        <div className="border-b p-4 text-center">
          <div className="text-base font-bold text-blue-600">CỔNG KHÁCH THUÊ</div>
          <div className="text-xs text-slate-400">Tiện ích phòng trọ</div>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={tenantMenuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout>
        <Header className="flex items-center justify-between !bg-white px-6 shadow-sm">
          <Text>
            Khách thuê: <Text strong>{user?.fullName || user?.email}</Text>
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

        <Content className="bg-slate-50 p-6">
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