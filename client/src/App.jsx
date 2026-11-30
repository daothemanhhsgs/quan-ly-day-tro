import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

function PlaceholderHome() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-lg bg-white rounded-xl shadow p-8 text-center">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">
          Hệ thống Quản lý Dãy trọ
        </h1>
        <p className="text-slate-600">
          Bộ khung MERN Stack đã sẵn sàng. Các thành viên kéo nhánh <code>dev</code> về và bắt đầu phát triển theo file <code>TASK_TVx.md</code>.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      {/* TV1: Landing Page & Login */}
      <Route path="/" element={<PlaceholderHome />} />

      {/* TV1 sẽ gắn thêm ProtectedRoute cho /admin/* và /tenant/* sau khi hoàn thiện Auth */}
      {/* TV2: /admin/rooms, /admin/tenants, /admin/contracts */}
      {/* TV3: /admin/utilities, /admin/invoices */}
      {/* TV4: /admin/dashboard, /admin/maintenance, /tenant/* */}

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
