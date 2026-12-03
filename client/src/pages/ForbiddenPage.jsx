import React from 'react';
import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ForbiddenPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleBack = () => {
    if (!user) return navigate('/');
    navigate(user.role === 'ADMIN' ? '/admin/dashboard' : '/tenant/my-room');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <Result
        status="403"
        title="403 - Không có quyền truy cập"
        subTitle="Tài khoản hiện tại không được phép truy cập vào trang này."
        extra={
          <Button type="primary" onClick={handleBack}>
            Quay về trang của tôi
          </Button>
        }
      />
    </div>
  );
}