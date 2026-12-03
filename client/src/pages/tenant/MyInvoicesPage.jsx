import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Empty,
  Skeleton,
  Table,
  Tag,
  message,
} from 'antd';
import { EyeOutlined, FileTextOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import PortalPage from '../../components/tenant-dashboard/PortalPage';
import TenantInvoiceModal from '../../components/tenant-dashboard/TenantInvoiceModal';
import {
  formatDate,
  formatMoney,
  getApiErrorMessage,
} from '../../components/tenant-dashboard/portalUtils';

export default function MyInvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    axiosClient
      .get('/tenant/my-invoices')
      .then((response) => {
        if (active) setInvoices(response.data || []);
      })
      .catch((requestError) => {
        if (active) {
          const errorMessage = getApiErrorMessage(
            requestError,
            'Không thể tải danh sách hóa đơn.'
          );
          setError(errorMessage);
          message.error(errorMessage);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const columns = [
    {
      title: 'Kỳ hóa đơn',
      key: 'period',
      render: (_, invoice) =>
        `${String(invoice.month).padStart(2, '0')}/${invoice.year}`,
    },
    {
      title: 'Mã hóa đơn',
      dataIndex: 'invoiceCode',
      key: 'invoiceCode',
      render: (value) => value || '—',
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (value) => (
        <span className="font-semibold">{formatMoney(value)}</span>
      ),
    },
    {
      title: 'Hạn thanh toán',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: formatDate,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'PAID' ? 'green' : 'red'}>
          {status === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}
        </Tag>
      ),
    },
    {
      title: '',
      key: 'action',
      align: 'right',
      render: (_, invoice) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => setSelectedInvoice(invoice)}
        >
          Xem chi tiết
        </Button>
      ),
    },
  ];

  return (
    <PortalPage
      title="Hóa đơn của tôi"
      description="Hóa đơn tiền phòng dùng chung với các thành viên trong phòng."
      icon={<FileTextOutlined />}
    >
      {loading ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : error ? (
        <Alert type="error" showIcon message={error} />
      ) : invoices.length ? (
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={invoices}
          pagination={{ pageSize: 8, hideOnSinglePage: true }}
          scroll={{ x: 760 }}
        />
      ) : (
        <Empty description="Chưa có hóa đơn nào cho phòng của bạn." />
      )}
      <TenantInvoiceModal
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
      />
    </PortalPage>
  );
}
