import React from 'react';
import { Button, DatePicker } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import './billing.css';

export function BillingPage({ title, section, period, onPeriodChange, refreshing, onRefresh, children }) {
  return (
    <main className="billing-page">
      <header className="billing-header">
        <div>
          <nav className="billing-nav" aria-label="Quản lý thu phí">
            <Link to="/admin/utilities" aria-current={section === 'utilities' ? 'page' : undefined}>
              Điện nước
            </Link>
            <Link to="/admin/invoices" aria-current={section === 'invoices' ? 'page' : undefined}>
              Hóa đơn
            </Link>
          </nav>
          <h1>{title}</h1>
        </div>
        <div className="billing-period">
          <label htmlFor={`${section}-period`}>Kỳ thu phí</label>
          <div className="billing-period-controls">
            <DatePicker
              id={`${section}-period`}
              picker="month"
              value={period}
              onChange={onPeriodChange}
              allowClear={false}
              inputReadOnly
              disabledDate={(date) => date.year() < 2020}
              format="MM/YYYY"
              size="large"
            />
            <Button
              type="default"
              size="large"
              aria-label="Tải lại dữ liệu"
              icon={<ReloadOutlined />}
              loading={refreshing}
              onClick={onRefresh}
            />
          </div>
        </div>
      </header>
      {children}
    </main>
  );
}

export function BillingMetrics({ items }) {
  return (
    <dl className="billing-metrics">
      {items.map(({ label, value, icon, accent }) => (
        <div className="billing-metric" key={label}>
          <span className={`billing-metric-icon billing-metric-${accent || 'blue'}`} aria-hidden="true">
            {icon}
          </span>
          <div>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

export const formatMoney = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
}).format;

export const formatNumber = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 6,
}).format;
