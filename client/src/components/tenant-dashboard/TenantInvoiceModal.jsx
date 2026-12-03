import { Button, Descriptions, Divider, Modal, Tag } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import {
  formatDate,
  formatMoney,
  getInvoiceDetails,
} from './portalUtils';

export default function TenantInvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;

  const isUnpaid = invoice.status === 'UNPAID';
  const detailRows = getInvoiceDetails(invoice.details);

  return (
    <Modal
      title={`Chi tiết hóa đơn ${invoice.invoiceCode || ''}`}
      open={Boolean(invoice)}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose}>
          Đóng
        </Button>,
      ]}
      width={650}
      destroyOnClose
    >
      <Descriptions
        size="small"
        column={{ xs: 1, sm: 2 }}
        items={[
          {
            key: 'period',
            label: 'Kỳ hóa đơn',
            children: `${String(invoice.month).padStart(2, '0')}/${invoice.year}`,
          },
          {
            key: 'status',
            label: 'Trạng thái',
            children: (
              <Tag color={isUnpaid ? 'red' : 'green'}>
                {isUnpaid ? 'Chưa thanh toán' : 'Đã thanh toán'}
              </Tag>
            ),
          },
          {
            key: 'due',
            label: 'Hạn thanh toán',
            children: formatDate(invoice.dueDate),
          },
          {
            key: 'paid',
            label: 'Ngày thanh toán',
            children: formatDate(invoice.paidAt),
          },
        ]}
      />
      <Divider className="my-4" />
      <h3 className="mb-3 text-base font-semibold">Bảng kê chi phí</h3>
      <div className="space-y-3">
        {detailRows.map((row) => (
          <div
            key={row.label}
            className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2"
          >
            <span className="text-slate-600">{row.label}</span>
            <span className="font-medium text-slate-800">
              {formatMoney(row.amount)}
            </span>
          </div>
        ))}
        <div className="flex justify-between gap-4 pt-1 text-base font-bold">
          <span>Tổng cộng</span>
          <span className="text-blue-700">{formatMoney(invoice.totalAmount)}</span>
        </div>
      </div>

      {isUnpaid && (
        <>
          <Divider />
          <div className="rounded-xl bg-blue-50 p-4 text-center">
            <h3 className="mb-1 text-base font-semibold text-slate-800">
              Quét mã VietQR để thanh toán
            </h3>
            {invoice.vietqrUrl ? (
              <>
                <img
                  src={invoice.vietqrUrl}
                  alt={`Mã VietQR hóa đơn ${invoice.invoiceCode || ''}`}
                  className="mx-auto my-3 h-56 w-56 rounded-lg bg-white object-contain p-2"
                />
                <p className="mb-3 text-sm text-slate-600">
                  Nội dung chuyển khoản: <strong>{invoice.invoiceCode}</strong>
                </p>
                <a
                  href={invoice.vietqrUrl}
                  download={`vietqr-${invoice.invoiceCode || 'invoice'}.png`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button icon={<DownloadOutlined />}>Tải ảnh mã QR</Button>
                </a>
              </>
            ) : (
              <p className="mb-0 mt-3 text-sm text-amber-700">
                Chưa cấu hình thông tin ngân hàng để tạo mã VietQR. Vui lòng liên
                hệ chủ trọ.
              </p>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
