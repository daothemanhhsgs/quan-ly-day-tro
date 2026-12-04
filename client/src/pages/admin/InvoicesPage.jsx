import React, { useEffect, useState } from 'react';
import { Alert, Button, Empty, Modal, Popconfirm, Select, Space, Table, Tag, message } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  FileTextOutlined,
  MailOutlined,
  PlusOutlined,
  QrcodeOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { BillingMetrics, BillingPage, formatMoney } from '../../components/billing/BillingPage';
import InvoiceDetailModal from '../../components/billing/InvoiceDetailModal';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'UNPAID', label: 'Chưa thanh toán' },
  { value: 'PAID', label: 'Đã thanh toán' },
];

const METHOD_OPTIONS = [
  { value: 'CASH', label: 'Tiền mặt' },
  { value: 'BANK_TRANSFER', label: 'Chuyển khoản' },
];

const chargeColumn = (title, field) => ({
  title,
  key: field,
  width: 104,
  align: 'right',
  render: (_, { details }) => (
    <span className="billing-number">{details?.[field] == null ? '—' : formatMoney(details[field])}</span>
  ),
});

export default function InvoicesPage() {
  const [period, setPeriod] = useState(() => dayjs().startOf('month'));
  const [refresh, setRefresh] = useState(0);
  const [status, setStatus] = useState('ALL');
  const [view, setView] = useState({ key: null, invoices: [], loading: true, error: null });
  const [eligibleRooms, setEligibleRooms] = useState({ key: null, rooms: [] });
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [payment, setPayment] = useState(null);
  const [isPaying, setIsPaying] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [sendingId, setSendingId] = useState(null);
  const [generateDialog, setGenerateDialog] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateResult, setGenerateResult] = useState(null);
  const [notify, notificationHolder] = message.useMessage();

  const periodKey = period.format('YYYY-MM');
  const month = period.month() + 1;
  const year = period.year();
  const invoices = view.key === periodKey ? view.invoices : [];
  const rooms = eligibleRooms.key === periodKey ? eligibleRooms.rooms : [];
  const loading = view.key !== periodKey || view.loading;
  const visibleInvoices = status === 'ALL'
    ? invoices
    : invoices.filter((invoice) => invoice.status === status);
  const paidTotal = invoices.reduce((total, invoice) =>
    invoice.status === 'PAID' ? total + invoice.totalAmount : total, 0);
  const unpaidTotal = invoices.reduce((total, invoice) =>
    invoice.status === 'UNPAID' ? total + invoice.totalAmount : total, 0);

  useEffect(() => {
    const controller = new AbortController();
    const config = { params: { month, year }, signal: controller.signal };
    setView((current) => ({
      key: periodKey,
      invoices: current.key === periodKey ? current.invoices : [],
      loading: true,
      error: null,
    }));

    axiosClient.get('/invoices', config)
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setView({ key: periodKey, invoices: data.invoices, loading: false, error: null });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setView({
            key: periodKey,
            invoices: [],
            loading: false,
            error: error?.message || 'Không thể tải danh sách hóa đơn.',
          });
        }
      });

    axiosClient.get('/utilities', config)
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setEligibleRooms({
            key: periodKey,
            rooms: data.readings.filter((room) => room.isRecorded && room.contractId),
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setEligibleRooms({ key: periodKey, rooms: [] });
      });

    return () => controller.abort();
  }, [month, year, periodKey, refresh]);

  useEffect(() => {
    if (!detailId) return undefined;
    const controller = new AbortController();
    axiosClient.get(`/invoices/${detailId}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setDetail({ id: detailId, invoice: data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDetail({ id: detailId, error: error?.message || 'Không thể tải chi tiết hóa đơn.' });
        }
      });
    return () => controller.abort();
  }, [detailId]);

  function openDetail(id) {
    setDetail(null);
    setDetailId(id);
  }

  async function generateInvoices() {
    if (!generateDialog || isGenerating) return;
    setIsGenerating(true);

    try {
      const request = { month, year };
      if (generateDialog.contractId) request.contractId = generateDialog.contractId;
      const { data } = await axiosClient.post('/invoices/generate', request);
      setGenerateResult({ key: periodKey, ...data });
      setGenerateDialog(null);
      setStatus('ALL');
      setRefresh((value) => value + 1);
    } catch (error) {
      notify.error(error?.message || 'Không thể tạo hóa đơn.');
    } finally {
      setIsGenerating(false);
    }
  }

  async function confirmPayment() {
    if (!payment || isPaying) return;
    setIsPaying(true);

    try {
      const body = payment.method ? { paymentMethod: payment.method } : {};
      const { data, message: responseMessage } = await axiosClient.put(`/invoices/${payment.invoice._id}/pay`, body);
      setView((current) => {
        if (current.key !== periodKey) return current;
        return {
          ...current,
          invoices: current.invoices.map((invoice) => invoice._id === data._id ? data : invoice),
        };
      });
      setPayment(null);
      notify.success(responseMessage || 'Đã xác nhận thanh toán.');
    } catch (error) {
      notify.error(error?.message || 'Không thể xác nhận thanh toán.');
      setRefresh((value) => value + 1);
    } finally {
      setIsPaying(false);
    }
  }

  async function sendReminder(invoice) {
    if (sendingId) return;
    setSendingId(invoice._id);

    try {
      const { message: responseMessage } = await axiosClient.post(`/invoices/${invoice._id}/send-email`);
      notify.success(responseMessage || 'Đã gửi email nhắc thanh toán.');
    } catch (error) {
      notify.error(error?.message || 'Không thể gửi email nhắc thanh toán.');
    } finally {
      setSendingId(null);
    }
  }

  async function removeInvoice(invoice) {
    if (deletingId) return;
    setDeletingId(invoice._id);

    try {
      const { message: responseMessage } = await axiosClient.delete(`/invoices/${invoice._id}`);
      setView((current) => ({
        ...current,
        invoices: current.invoices.filter(({ _id }) => _id !== invoice._id),
      }));
      setDetailId((current) => current === invoice._id ? null : current);
      notify.success(responseMessage || 'Đã xóa hóa đơn.');
    } catch (error) {
      notify.error(error?.message || 'Không thể xóa hóa đơn.');
    } finally {
      setRefresh((value) => value + 1);
      setDeletingId(null);
    }
  }

  const columns = [
    {
      title: 'Hóa đơn',
      dataIndex: 'invoiceCode',
      width: 200,
      render: (code, invoice) => (
        <div className="grid gap-1">
          <strong>{code}</strong>
          <span className="text-slate-600">
            {invoice.roomNumber ? `Phòng ${invoice.roomNumber}` : '—'}
            {invoice.representative?.fullName && ` · ${invoice.representative.fullName}`}
          </span>
        </div>
      ),
    },
    chargeColumn('Tiền phòng', 'roomRent'),
    chargeColumn('Tiền điện', 'electricAmount'),
    chargeColumn('Tiền nước', 'waterAmount'),
    chargeColumn('Dịch vụ', 'totalServiceFee'),
    {
      title: 'Tổng tiền',
      dataIndex: 'totalAmount',
      width: 128,
      align: 'right',
      render: (total) => <strong className="billing-number">{formatMoney(total)}</strong>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      width: 126,
      render: (value) => value === 'PAID'
        ? <Tag color="green">Đã thanh toán</Tag>
        : <Tag color="gold">Chưa thanh toán</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 248,
      render: (_, invoice) => (
        <Space wrap size={[4, 6]}>
          <Button
            size="small"
            aria-label="Xem hóa đơn"
            icon={<QrcodeOutlined />}
            disabled={deletingId === invoice._id}
            onClick={() => openDetail(invoice._id)}
          >
            Xem hóa đơn
          </Button>
          {invoice.status === 'UNPAID' && (
            <>
              <Button
                type="primary"
                size="small"
                disabled={deletingId === invoice._id}
                onClick={() => setPayment({ invoice, method: undefined })}
              >
                Xác nhận thu
              </Button>
              {invoice.representative?.email && (
                <Popconfirm
                  title="Gửi email nhắc thanh toán?"
                  description={`Gửi cho ${invoice.representative.fullName || 'người đại diện'}.`}
                  okText="Gửi"
                  cancelText="Hủy"
                  onConfirm={() => sendReminder(invoice)}
                >
                  <Button
                    size="small"
                    aria-label={`Gửi email nhắc thanh toán hóa đơn ${invoice.invoiceCode}`}
                    icon={<MailOutlined />}
                    disabled={deletingId === invoice._id || (Boolean(sendingId) && sendingId !== invoice._id)}
                    loading={sendingId === invoice._id}
                  />
                </Popconfirm>
              )}
              <Popconfirm
                title="Xóa hóa đơn chưa thanh toán?"
                description="Bạn có thể lập lại hóa đơn từ chỉ số điện nước đã chốt."
                okText="Xóa hóa đơn"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                onConfirm={() => removeInvoice(invoice)}
              >
                <Button
                  size="small"
                  danger
                  aria-label={`Xóa hóa đơn ${invoice.invoiceCode}`}
                  icon={<DeleteOutlined />}
                  disabled={Boolean(deletingId) || sendingId === invoice._id}
                  loading={deletingId === invoice._id}
                >
                  Xóa
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  const currentResult = generateResult?.key === periodKey ? generateResult : null;
  const missingReadings = currentResult?.missingReadings ?? [];
  const invalidReadings = currentResult?.invalidReadings ?? [];
  const hasReadingIssues = missingReadings.length + invalidReadings.length > 0;
  const skippedCount = currentResult?.skippedCount ?? 0;
  const roomLabels = (entries) => entries.map(({ roomNumber, roomId }) => roomNumber || roomId).join(', ');
  const currentDetail = detail?.id === detailId ? detail : null;
  const roomsWithoutInvoice = rooms.filter((room) =>
    !invoices.some((invoice) => invoice.roomId === room.roomId));

  return (
    <BillingPage
      title="Quản lý hóa đơn"
      section="invoices"
      period={period}
      onPeriodChange={setPeriod}
      refreshing={loading}
      onRefresh={() => setRefresh((value) => value + 1)}
    >
      {notificationHolder}
      <BillingMetrics items={[
        { label: 'Hóa đơn trong kỳ', value: invoices.length, icon: <FileTextOutlined /> },
        { label: 'Đã thu', value: formatMoney(paidTotal), icon: <CheckCircleOutlined />, accent: 'green' },
        { label: 'Còn phải thu', value: formatMoney(unpaidTotal), icon: <ClockCircleOutlined />, accent: 'gold' },
      ]} />

      {view.key === periodKey && view.error && <Alert type="error" showIcon message={view.error} />}
      {currentResult && (
        <Alert
          type={hasReadingIssues || skippedCount > 0 ? 'warning' : 'success'}
          closable
          onClose={() => setGenerateResult(null)}
          showIcon
          message={
            <div className="billing-generate-summary">
              <strong>Đã tạo {currentResult.generatedCount} hóa đơn.</strong>
              {currentResult.existingCount > 0 && <span>{currentResult.existingCount} phòng đã có hóa đơn.</span>}
              {skippedCount > 0 && <span>Bỏ qua {skippedCount} phòng do phòng hoặc hợp đồng đã thay đổi.</span>}
            </div>
          }
          description={hasReadingIssues && (
            <div>
              {missingReadings.length > 0 && <div>Chưa chốt điện nước: {roomLabels(missingReadings)}.</div>}
              {invalidReadings.length > 0 && <div>Chỉ số cần kiểm tra: {roomLabels(invalidReadings)}.</div>}
              <Link to="/admin/utilities" className="font-semibold text-blue-700 hover:underline">
                Mở bảng chỉ số
              </Link>
            </div>
          )}
        />
      )}

      <section className="billing-panel" aria-labelledby="invoice-table-title">
        <div className="billing-panel-header">
          <h2 id="invoice-table-title">Hóa đơn theo kỳ</h2>
          <Space wrap>
            <Select
              aria-label="Lọc trạng thái hóa đơn"
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              style={{ minWidth: 178 }}
            />
            <Button
              type="primary"
              aria-label="Tạo hóa đơn"
              icon={<PlusOutlined />}
              onClick={() => setGenerateDialog({ contractId: undefined })}
              disabled={loading}
            >
              Tạo hóa đơn
            </Button>
          </Space>
        </div>

        <Table
          columns={columns}
          dataSource={visibleInvoices}
          rowKey="_id"
          size="middle"
          loading={loading}
          pagination={{ pageSize: 12, showSizeChanger: false, hideOnSinglePage: true }}
          scroll={{ x: 1120 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có hóa đơn phù hợp." /> }}
        />
      </section>

      <Modal
        title={`Tạo hóa đơn kỳ ${period.format('MM/YYYY')}`}
        open={Boolean(generateDialog)}
        onCancel={() => setGenerateDialog(null)}
        onOk={generateInvoices}
        okText="Tạo hóa đơn"
        cancelText="Hủy"
        confirmLoading={isGenerating}
        cancelButtonProps={{ disabled: isGenerating }}
        closable={!isGenerating}
        maskClosable={!isGenerating}
        keyboard={!isGenerating}
      >
        <p>Hóa đơn được tạo cho các phòng đã chốt điện nước trong kỳ này.</p>
        <div className="billing-generate-field">
          <label htmlFor="invoice-generate-room">Phạm vi tạo hóa đơn</label>
          <Select
            id="invoice-generate-room"
            value={generateDialog?.contractId || 'ALL'}
            onChange={(contractId) => setGenerateDialog({ contractId: contractId === 'ALL' ? undefined : contractId })}
            options={[
              { value: 'ALL', label: 'Tất cả phòng đủ điều kiện' },
              ...roomsWithoutInvoice.map(({ contractId, roomNumber }) => ({
                value: contractId,
                label: `Phòng ${roomNumber}`,
              })),
            ]}
            disabled={isGenerating}
          />
        </div>
      </Modal>

      <Modal
        title="Xác nhận đã thu tiền"
        open={Boolean(payment)}
        onCancel={() => setPayment(null)}
        onOk={confirmPayment}
        okText="Xác nhận đã thu"
        cancelText="Hủy"
        confirmLoading={isPaying}
        cancelButtonProps={{ disabled: isPaying }}
        closable={!isPaying}
        maskClosable={!isPaying}
        keyboard={!isPaying}
      >
        {payment && (
          <>
            <p>
              Hóa đơn <strong>{payment.invoice.invoiceCode}</strong> có tổng tiền{' '}
              <strong>{formatMoney(payment.invoice.totalAmount)}</strong>.
            </p>
            <div className="billing-generate-field">
              <label htmlFor="invoice-payment-method">Phương thức thanh toán</label>
              <Select
                id="invoice-payment-method"
                placeholder="Chọn nếu có"
                options={METHOD_OPTIONS}
                value={payment.method}
                onChange={(method) => setPayment({ ...payment, method })}
                disabled={isPaying}
                allowClear
              />
            </div>
          </>
        )}
      </Modal>

      <InvoiceDetailModal
        open={Boolean(detailId)}
        loading={Boolean(detailId) && !currentDetail}
        invoice={currentDetail?.invoice}
        error={currentDetail?.error}
        onClose={() => setDetailId(null)}
      />
    </BillingPage>
  );
}
