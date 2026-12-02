import React, { useMemo, useState } from 'react';
import { Button, Popconfirm, Select, Space, Table, Tag, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { AdminCollection, apiError, formatDate, formatMoney, useAdminList } from '../../components/admin-core/AdminCollection';
import ContractFormModal from '../../components/admin-core/ContractFormModal';
import ContractMembersModal from '../../components/admin-core/ContractMembersModal';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'ACTIVE', label: 'Đang hiệu lực' },
  { value: 'ENDED', label: 'Đã thanh lý' },
];

export default function ContractsPage() {
  const [status, setStatus] = useState('ALL');
  const [creating, setCreating] = useState(false);
  const [members, setMembers] = useState(null);
  const [ending, setEnding] = useState(null);
  const [notify, holder] = message.useMessage();
  const filters = useMemo(() => ({ status: status === 'ALL' ? undefined : status }), [status]);
  const list = useAdminList('/contracts', 'contracts', filters);
  const selectedContract = list.rows.find((contract) => contract._id === members) ?? null;

  async function terminate(contract) {
    if (ending) return;
    setEnding(contract._id);
    try {
      const response = await axiosClient.put('/contracts/' + contract._id + '/terminate', {});
      if (members === contract._id) setMembers(null);
      notify.success(response.message || 'Đã thanh lý hợp đồng.');
      list.reload();
    } catch (error) {
      notify.error(apiError(error, 'Không thể thanh lý hợp đồng.'));
    } finally {
      setEnding(null);
    }
  }

  const columns = [
    {
      title: 'Phòng', dataIndex: 'roomId', width: 108,
      render: (room) => <strong>{room?.roomNumber || '—'}</strong>,
    },
    {
      title: 'Người đại diện', dataIndex: 'tenants', width: 174,
      render: (tenants) => {
        const representative = tenants?.find((member) => member.isRepresentative && member.status === 'ACTIVE')
          ?? tenants?.find((member) => member.isRepresentative);
        return representative?.userId?.fullName || '—';
      },
    },
    {
      title: 'Số người đang ở', dataIndex: 'currentOccupants', width: 143,
      render: (value, contract) => <strong>{value ?? 0}/{contract.roomId?.maxOccupants ?? '—'} người</strong>,
    },
    {
      title: 'Thời hạn', key: 'term', width: 170,
      render: (_, contract) => formatDate(contract.startDate) + ' – ' + formatDate(contract.endDate),
    },
    { title: 'Tiền cọc', dataIndex: 'deposit', width: 120, align: 'right', render: formatMoney },
    {
      title: 'Trạng thái', dataIndex: 'status', width: 130,
      render: (value) => value === 'ACTIVE' ? <Tag color="green">Đang hiệu lực</Tag> : <Tag>Đã thanh lý</Tag>,
    },
    {
      title: 'Thao tác', key: 'actions', width: 280,
      render: (_, contract) => (
        <Space wrap size={5}>
          <Button size="small" onClick={() => setMembers(contract._id)}>Quản lý thành viên</Button>
          {contract.status === 'ACTIVE' && (
            <Popconfirm
              title="Thanh lý hợp đồng này?"
              description="Các thành viên đang ở sẽ được ghi nhận chuyển đi và phòng sẽ trở về trạng thái còn trống."
              okText="Thanh lý"
              cancelText="Hủy"
              onConfirm={() => terminate(contract)}
            >
              <Button
                size="small"
                danger
                disabled={Boolean(ending) && ending !== contract._id}
                loading={ending === contract._id}
              >
                Thanh lý hợp đồng
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <AdminCollection
      title="Quản lý hợp đồng"
      error={list.error}
      actions={(
        <Button type="primary" icon={<PlusOutlined />} aria-label="Tạo hợp đồng mới" onClick={() => setCreating(true)}>
          Tạo hợp đồng mới
        </Button>
      )}
      filters={(
        <>
          <Select
            className="admin-core-filter-status"
            aria-label="Lọc trạng thái hợp đồng"
            value={status}
            onChange={setStatus}
            options={STATUS_OPTIONS}
          />
          {list.error && <Button onClick={list.reload}>Tải lại</Button>}
        </>
      )}
    >
      {holder}
      <Table
        rowKey="_id"
        columns={columns}
        dataSource={list.rows}
        loading={list.loading}
        scroll={{ x: 1122 }}
        pagination={{ pageSize: 12, hideOnSinglePage: true }}
        locale={{ emptyText: 'Chưa có hợp đồng phù hợp.' }}
      />
      {creating && (
        <ContractFormModal
          onClose={() => setCreating(false)}
          onSaved={(response) => {
            notify.success(response.message || 'Đã tạo hợp đồng.');
            setCreating(false);
            setStatus('ALL');
            list.reload();
          }}
        />
      )}
      {selectedContract && (
        <ContractMembersModal contract={selectedContract} onChanged={list.reload} onClose={() => setMembers(null)} />
      )}
    </AdminCollection>
  );
}
