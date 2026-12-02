import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, Form, Input, Button, Alert, Typography, message } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';

const { Title, Text } = Typography;

export default function LoginPage() {
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate(user.role === 'ADMIN' ? '/admin/dashboard' : '/tenant/my-room', {
        replace: true,
      });
    }
  }, [user, navigate]);

  const handleFinish = async (values) => {
    setErrorMsg('');
    try {
      setSubmitting(true);
      const res = await axiosClient.post('/auth/login', {
        identifier: values.identifier.trim(),
        password: values.password,
      });

      const { token, user: loggedInUser } = res.data;
      login(loggedInUser, token);

      message.success(res.message || 'Đăng nhập thành công!');
      if (loggedInUser.role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/tenant/my-room', { replace: true });
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Đăng nhập thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <Card className="w-full max-w-md rounded-2xl shadow-lg">
        <div className="mb-6 text-center">
          <Title level={3} className="!mb-1">
            Quản Lý Dãy Trọ
          </Title>
          <Text type="secondary">Đăng nhập dành cho Chủ trọ và Khách thuê</Text>
        </div>

        {errorMsg && (
          <Alert message={errorMsg} type="error" showIcon className="mb-4" />
        )}

        <Form layout="vertical" onFinish={handleFinish} size="large">
          <Form.Item
            label="Số điện thoại hoặc Email"
            name="identifier"
            rules={[
              { required: true, message: 'Vui lòng nhập số điện thoại hoặc email.' },
            ]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="vd: admin@daytro.local hoặc 0912345678"
            />
          </Form.Item>

          <Form.Item
            label="Mật khẩu"
            name="password"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu.' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Nhập mật khẩu"
            />
          </Form.Item>

          <Form.Item className="mb-2">
            <Button type="primary" htmlType="submit" loading={submitting} block>
              Đăng nhập
            </Button>
          </Form.Item>
        </Form>

        <div className="mt-4 text-center">
          <Link to="/" className="text-sm text-blue-600 hover:underline">
            &larr; Quay về trang chủ xem phòng trống
          </Link>
        </div>
      </Card>
    </div>
  );
}