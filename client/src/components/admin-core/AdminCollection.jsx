import React, { useEffect, useState } from 'react';
import { Alert, Tag } from 'antd';
import { NavLink } from 'react-router-dom';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import './admin-collection.css';

export const EMPTY_FILTER = Object.freeze({});

export const ROOM_STATUS = {
  AVAILABLE: { text: 'Còn trống', color: 'green' },
  OCCUPIED: { text: 'Đang thuê', color: 'blue' },
  MAINTENANCE: { text: 'Bảo trì', color: 'orange' },
};

const pages = [
  ['/admin/rooms', 'Phòng'],
  ['/admin/tenants', 'Khách thuê'],
  ['/admin/contracts', 'Hợp đồng'],
];

const vietnameseMoney = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function formatMoney(value) {
  return Number.isFinite(value) ? vietnameseMoney.format(value) : '—';
}

export function formatDate(value) {
  if (!value) return '—';
  const date = dayjs(value);
  return date.isValid() ? date.format('DD/MM/YYYY') : '—';
}

export function apiError(error, fallback) {
  return error?.response?.data?.message || (error?.success === false && error.message) || fallback;
}

export function useAdminList(endpoint, dataKey, params = EMPTY_FILTER, enabled = true) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ rows: [], loading: true, error: null });

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    setResult((current) => ({ ...current, loading: true, error: null }));

    axiosClient.get(endpoint, { params, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setResult({ rows: data?.[dataKey] ?? [], loading: false, error: null });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ rows: [], loading: false, error: apiError(error, 'Không thể tải dữ liệu. Hãy thử lại.') });
        }
      });

    return () => controller.abort();
  }, [endpoint, dataKey, params, version, enabled]);

  return { ...result, reload: () => setVersion((value) => value + 1) };
}

export function RoomStatus({ status }) {
  const item = ROOM_STATUS[status];
  return item ? <Tag color={item.color}>{item.text}</Tag> : <span>—</span>;
}

export function AdminCollection({ title, actions, filters, error, children }) {
  return (
    <main className="admin-core">
      <header className="admin-core-header">
        <nav className="admin-core-nav" aria-label="Quản lý dãy trọ">
          {pages.map(([url, label]) => <NavLink key={url} to={url}>{label}</NavLink>)}
        </nav>
        <div className="admin-core-title">
          <h1>{title}</h1>
          <div className="admin-core-actions">{actions}</div>
        </div>
      </header>
      {error && <Alert className="admin-core-error" showIcon type="error" message={error} />}
      <section className="admin-core-panel" aria-label={title}>
        <div className="admin-core-filters">{filters}</div>
        {children}
      </section>
    </main>
  );
}
