import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Alert, Button, Modal, Skeleton } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { formatMoney, formatNumber } from './BillingPage';
import './invoice-receipt.css';

const SERVICE_LABELS = [
  ['wifi', 'Wi-Fi'],
  ['trash', 'Tiền rác'],
  ['parking', 'Gửi xe'],
  ['other', 'Dịch vụ khác'],
];

const PAYMENT_METHODS = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
};

const vietnameseDate = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const displayNumber = (value) => value == null ? '—' : formatNumber(value);
const displayMoney = (value) => value == null ? '—' : formatMoney(value);

function InvoiceReceipt({ invoice }) {
  const [qrFailed, setQrFailed] = useState(false);
  const details = invoice.details ?? {};
  const paid = invoice.status === 'PAID';
  const qrUrl = !paid && !qrFailed ? invoice.vietqrUrl : null;
  const services = SERVICE_LABELS.filter(([field]) => details.serviceFees?.[field] > 0);
  const serviceDetail = services.map(([field, label]) =>
    `${label} ${formatMoney(details.serviceFees[field])}`).join(' · ');

  const lines = [
    { label: 'Tiền phòng', amount: details.roomRent },
    {
      label: 'Tiền điện',
      explanation: details.electricUsed == null ? null :
        `${displayNumber(details.oldElectric)} → ${displayNumber(details.newElectric)} kWh · ${displayNumber(details.electricUsed)} kWh × ${displayMoney(details.electricPrice)}/kWh`,
      amount: details.electricAmount,
    },
    {
      label: 'Tiền nước',
      explanation: details.waterUsed == null ? null :
        `${displayNumber(details.oldWater)} → ${displayNumber(details.newWater)} m³ · ${displayNumber(details.waterUsed)} m³ × ${displayMoney(details.waterPrice)}/m³`,
      amount: details.waterAmount,
    },
    { label: 'Phí dịch vụ', explanation: serviceDetail, amount: details.totalServiceFee },
  ];

  return (
    <article className="invoice-receipt">
      <header className="invoice-receipt-heading">
        <div>
          <h2>{paid ? 'Phiếu thu tiền phòng' : 'Hóa đơn tiền phòng'}</h2>
          <p>{invoice.invoiceCode}</p>
        </div>
        <span className={`invoice-receipt-status ${paid ? 'is-paid' : ''}`}>
          {paid ? 'Đã thanh toán' : 'Chưa thanh toán'}
        </span>
      </header>

      <dl className="invoice-receipt-meta">
        <div>
          <dt>Kỳ thanh toán</dt>
          <dd>{String(invoice.month).padStart(2, '0')}/{invoice.year}</dd>
        </div>
        <div>
          <dt>Phòng</dt>
          <dd>{invoice.roomNumber || '—'}</dd>
        </div>
        <div>
          <dt>Người đại diện</dt>
          <dd>{invoice.representative?.fullName || '—'}</dd>
        </div>
        {invoice.dueDate && !paid && (
          <div>
            <dt>Hạn thanh toán</dt>
            <dd>{vietnameseDate.format(new Date(invoice.dueDate))}</dd>
          </div>
        )}
        {invoice.paidAt && paid && (
          <div>
            <dt>Ngày thu tiền</dt>
            <dd>{vietnameseDate.format(new Date(invoice.paidAt))}</dd>
          </div>
        )}
        {paid && PAYMENT_METHODS[invoice.paymentMethod] && (
          <div>
            <dt>Phương thức</dt>
            <dd>{PAYMENT_METHODS[invoice.paymentMethod]}</dd>
          </div>
        )}
      </dl>

      <div className={`invoice-receipt-breakdown ${qrUrl ? 'has-qr' : ''}`}>
        <table>
          <caption className="sr-only">Chi tiết các khoản thu</caption>
          <thead>
            <tr><th scope="col">Khoản thu</th><th scope="col">Thành tiền</th></tr>
          </thead>
          <tbody>
            {lines.map(({ label, explanation, amount }) => (
              <tr key={label}>
                <th scope="row">
                  {label}
                  {explanation && <small>{explanation}</small>}
                </th>
                <td>{displayMoney(amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{paid ? 'Tổng đã thu' : 'Tổng thanh toán'}</th>
              <td>{formatMoney(invoice.totalAmount)}</td>
            </tr>
          </tfoot>
        </table>
        {qrUrl && (
          <figure className="invoice-receipt-qr">
            <img
              src={qrUrl}
              alt="Mã VietQR thanh toán hóa đơn"
              width="154"
              height="154"
              onError={() => setQrFailed(true)}
            />
            <figcaption>Quét mã để chuyển khoản</figcaption>
          </figure>
        )}
      </div>
      {qrFailed && <p className="invoice-receipt-qr-note">Không tải được mã VietQR.</p>}
    </article>
  );
}

export default function InvoiceDetailModal({ open, invoice, loading, error, onClose }) {
  const printRoot = useRef(null);

  async function printInvoice() {
    const qr = printRoot.current?.querySelector('img');
    if (qr) {
      try {
        await qr.decode();
      } catch {
        // The receipt remains printable if the QR provider or network is unavailable.
      }
    }
    window.print();
  }

  return (
    <>
      <Modal
        title="Chi tiết hóa đơn"
        open={open}
        onCancel={onClose}
        width={850}
        destroyOnHidden
        footer={[
          <Button key="close" onClick={onClose}>Đóng</Button>,
          <Button
            key="print"
            type="primary"
            aria-label="In / Xuất PDF"
            icon={<PrinterOutlined />}
            disabled={!invoice || loading}
            onClick={printInvoice}
          >
            In / Xuất PDF
          </Button>,
        ]}
      >
        {loading && <Skeleton active paragraph={{ rows: 6 }} />}
        {error && <Alert type="error" showIcon message={error} />}
        {invoice && <InvoiceReceipt key={invoice._id} invoice={invoice} />}
      </Modal>
      {open && invoice && createPortal(
        <div className="billing-print-root" ref={printRoot} aria-hidden="true">
          <InvoiceReceipt key={invoice._id} invoice={invoice} />
        </div>,
        document.body,
      )}
    </>
  );
}
