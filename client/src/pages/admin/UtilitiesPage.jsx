import React, { useEffect, useState } from 'react';
import { Alert, Button, Empty, InputNumber, Table, Tag, message } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  HomeOutlined,
  LockOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import { BillingMetrics, BillingPage, formatNumber } from '../../components/billing/BillingPage';

const METERS = [
  { title: 'Điện (kWh)', label: 'điện', oldField: 'oldElectric', newField: 'newElectric' },
  { title: 'Nước (m³)', label: 'nước', oldField: 'oldWater', newField: 'newWater' },
];

const isReading = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isLower = (oldValue, newValue) => isReading(oldValue) && isReading(newValue) && newValue < oldValue;

export default function UtilitiesPage() {
  const [period, setPeriod] = useState(() => dayjs().startOf('month'));
  const [refresh, setRefresh] = useState(0);
  const [view, setView] = useState({ key: null, rows: [], loading: true, error: null });
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState({});
  const [notify, notificationHolder] = message.useMessage();

  const periodKey = period.format('YYYY-MM');
  const month = period.month() + 1;
  const year = period.year();
  const rows = view.key === periodKey ? view.rows : [];
  const loading = view.key !== periodKey || view.loading;
  const recordedCount = rows.filter((row) => row.isRecorded).length;

  useEffect(() => {
    const controller = new AbortController();
    setView((current) => ({
      key: periodKey,
      rows: current.key === periodKey ? current.rows : [],
      loading: true,
      error: null,
    }));
    axiosClient.get('/utilities', { params: { month, year }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setView({ key: periodKey, rows: data.readings, loading: false, error: null });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setView({
            key: periodKey,
            rows: [],
            loading: false,
            error: error?.message || 'Không thể tải danh sách chỉ số điện nước.',
          });
        }
      });
    return () => controller.abort();
  }, [month, year, periodKey, refresh]);

  const draftKey = (row) => `${periodKey}:${row.roomId}`;
  const valuesFor = (row) => ({ ...row, ...drafts[draftKey(row)] });

  function updateDraft(row, field, value) {
    const key = draftKey(row);
    setDrafts((current) => ({ ...current, [key]: { ...current[key], [field]: value } }));
  }

  function canSave(row) {
    const values = valuesFor(row);
    return !row.isLocked && METERS.every(({ oldField, newField }) =>
      isReading(values[oldField]) && isReading(values[newField]) &&
      values[newField] >= values[oldField]);
  }

  async function saveReading(row) {
    const key = draftKey(row);
    if (!canSave(row) || saving[key]) return;

    const { oldElectric, newElectric, oldWater, newWater } = valuesFor(row);
    setSaving((current) => ({ ...current, [key]: true }));

    try {
      const { data } = await axiosClient.post('/utilities', {
        roomId: row.roomId,
        month,
        year,
        oldElectric,
        newElectric,
        oldWater,
        newWater,
      });
      const { invoiceUpdated, ...updatedReading } = data;
      setView((current) => {
        if (current.key !== periodKey) return current;
        return {
          ...current,
          rows: current.rows.map((entry) =>
            entry.roomId === row.roomId ? { ...entry, ...updatedReading } : entry),
        };
      });
      setDrafts((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      notify.success(invoiceUpdated
        ? `Đã lưu chỉ số phòng ${row.roomNumber} và cập nhật hóa đơn.`
        : `Đã lưu chỉ số phòng ${row.roomNumber}.`);
    } catch (error) {
      notify.error(error?.message || 'Không thể lưu chỉ số điện nước.');
    } finally {
      setSaving((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  function renderMeterField(row, meter, isOld) {
    const values = valuesFor(row);
    const field = isOld ? meter.oldField : meter.newField;
    const invalid = !isOld && isLower(values[meter.oldField], values[meter.newField]);
    const hintId = `reading-error-${row.roomId}-${field}`;
    const editable = !isOld || row.hasPreviousReading === false;

    if (!editable || row.isLocked) {
      return <span className="billing-number">{isReading(values[field]) ? formatNumber(values[field]) : '—'}</span>;
    }

    return (
      <>
        <InputNumber
          aria-label={`Chỉ số ${meter.label} ${isOld ? 'cũ' : 'mới'} phòng ${row.roomNumber}`}
          aria-describedby={invalid ? hintId : undefined}
          min={0}
          value={values[field] ?? null}
          onChange={(value) => updateDraft(row, field, value)}
          status={invalid ? 'error' : undefined}
          disabled={loading || saving[draftKey(row)]}
          style={{ width: '100%' }}
        />
        {invalid && <span id={hintId} className="billing-cell-hint">Số mới nhỏ hơn số cũ.</span>}
      </>
    );
  }

  const columns = [
    {
      title: 'Phòng',
      dataIndex: 'roomNumber',
      width: 144,
      render: (roomNumber, row) => (
        <div className="grid justify-items-start gap-1">
          <strong>{roomNumber}</strong>
          {row.isLocked
            ? <Tag color="blue" icon={<LockOutlined />}>Đã thu tiền</Tag>
            : <Tag color={row.isRecorded ? 'green' : 'gold'}>{row.isRecorded ? 'Đã chốt' : 'Chưa chốt'}</Tag>}
        </div>
      ),
    },
    ...METERS.map((meter) => ({
      title: meter.title,
      key: meter.label,
      children: [
        { title: 'Số cũ', key: meter.oldField, width: 114, render: (_, row) => renderMeterField(row, meter, true) },
        { title: 'Số mới', key: meter.newField, width: 138, render: (_, row) => renderMeterField(row, meter, false) },
        {
          title: 'Tiêu thụ',
          key: `used-${meter.label}`,
          width: 98,
          align: 'right',
          render: (_, row) => {
            const values = valuesFor(row);
            const oldValue = values[meter.oldField];
            const newValue = values[meter.newField];
            if (!isReading(oldValue) || !isReading(newValue) || newValue < oldValue) return '—';
            return <strong className="billing-number">{formatNumber(newValue - oldValue)}</strong>;
          },
        },
      ],
    })),
    {
      title: 'Thao tác',
      key: 'save',
      width: 105,
      render: (_, row) => (
        <Button
          aria-label={`Lưu chỉ số phòng ${row.roomNumber}`}
          type="primary"
          icon={<SaveOutlined />}
          size="small"
          disabled={loading || !canSave(row)}
          loading={Boolean(saving[draftKey(row)])}
          onClick={() => saveReading(row)}
        >
          Lưu
        </Button>
      ),
    },
  ];

  return (
    <BillingPage
      title="Chốt chỉ số điện nước"
      section="utilities"
      period={period}
      onPeriodChange={setPeriod}
      refreshing={loading}
      onRefresh={() => {
        if (!Object.keys(saving).length) setRefresh((value) => value + 1);
      }}
    >
      {notificationHolder}
      <BillingMetrics items={[
        { label: 'Phòng có hợp đồng', value: rows.length, icon: <HomeOutlined /> },
        { label: 'Đã chốt', value: recordedCount, icon: <CheckCircleOutlined />, accent: 'green' },
        { label: 'Cần chốt', value: rows.length - recordedCount, icon: <ClockCircleOutlined />, accent: 'gold' },
      ]} />
      {view.key === periodKey && view.error && <Alert type="error" showIcon message={view.error} />}
      <section className="billing-panel" aria-labelledby="utility-table-title">
        <div className="billing-panel-header">
          <h2 id="utility-table-title">Chỉ số theo phòng</h2>
        </div>
        <Table
          columns={columns}
          dataSource={rows}
          rowKey="roomId"
          size="middle"
          loading={loading}
          pagination={{ pageSize: 12, showSizeChanger: false, hideOnSinglePage: true }}
          scroll={{ x: 950 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Kỳ này chưa có phòng để hiển thị." /> }}
        />
      </section>
    </BillingPage>
  );
}
