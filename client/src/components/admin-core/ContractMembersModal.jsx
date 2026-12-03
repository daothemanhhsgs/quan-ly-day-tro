import React, { useState } from 'react';
import { Alert, Button, Col, Form, Input, Modal, Popconfirm, Row, Select, Space, Table, Tag, message } from 'antd';
import axiosClient from '../../api/axiosClient';
import { apiError, formatDate, useAdminList } from './AdminCollection';
import { availableTenants, tenantOptions } from './ContractFormModal';

function memberId(member) {
  return typeof member.userId === 'string' ? member.userId : member.userId?._id;
}

export default function ContractMembersModal({ contract, onClose, onChanged }) {
  const [form] = Form.useForm();
  const [operation, setOperation] = useState(null);
  const [notify, holder] = message.useMessage();
  const url = '/contracts/' + contract._id;
  const memberList = useAdminList(url + '/members', 'members');
  const active = contract.status === 'ACTIVE';
  const tenants = useAdminList('/tenants', 'tenants', availableTenants, active);
  const currentMembers = memberList.rows.filter((member) => member.status === 'ACTIVE');
  const currentIds = new Set(currentMembers.map(memberId));
  const capacity = contract.roomId?.maxOccupants;
  const full = Number.isFinite(capacity) && currentMembers.length >= capacity;
  const disabled = Boolean(operation) || memberList.loading || Boolean(memberList.error);
  const tenantChoices = tenantOptions(tenants.rows).filter((option) => !currentIds.has(option.value));

  async function change(key, method, endpoint, body) {
    if (operation) return;
    setOperation(key);
    try {
      const response = await axiosClient[method](endpoint, body);
      if (key === 'add') form.resetFields();
      memberList.reload();
      tenants.reload();
      onChanged();
      notify.success(response.message || 'Đã cập nhật thành viên.');
    } catch (error) {
      notify.error(apiError(error, 'Không thể cập nhật thành viên.'));
    } finally {
      setOperation(null);
    }
  }

  function addMember(values) {
    const payload = { userId: values.userId };
    if (values.joinedAt) payload.joinedAt = values.joinedAt;
    return change('add', 'post', url + '/members', payload);
  }

  const columns = [
    {
      title: 'Thành viên', dataIndex: 'userId', width: 145,
      render: (user) => (
        <div>
          <strong>{user?.fullName || '—'}</strong>
          {user?.phone && <div className="admin-core-member-contact">{user.phone}</div>}
        </div>
      ),
    },
    {
      title: 'Trạng thái', dataIndex: 'status', width: 133,
      render: (status, member) => (
        <Space wrap size={4}>
          {status === 'ACTIVE' ? <Tag color="green">Đang ở</Tag> : <Tag>Đã chuyển đi</Tag>}
          {member.isRepresentative && <Tag color="blue">Đại diện</Tag>}
        </Space>
      ),
    },
    { title: 'Ngày vào', dataIndex: 'joinedAt', width: 93, render: formatDate },
    { title: 'Ngày đi', dataIndex: 'leftAt', width: 93, render: formatDate },
    {
      title: 'Thao tác', key: 'actions', width: 182,
      render: (_, member) => {
        const id = memberId(member);
        if (!active || member.status !== 'ACTIVE' || member.isRepresentative || !id) return '—';
        return (
          <Space wrap size={4}>
            <Popconfirm
              title="Chuyển quyền đại diện cho thành viên này?"
              okText="Xác nhận"
              cancelText="Hủy"
              onConfirm={() => change('representative', 'put', url + '/change-representative', { userId: id })}
            >
              <Button size="small" disabled={disabled}>Đặt làm đại diện</Button>
            </Popconfirm>
            <Popconfirm
              title="Ghi nhận thành viên chuyển đi?"
              okText="Chuyển đi"
              cancelText="Hủy"
              onConfirm={() => change('leave', 'put', url + '/members/' + id + '/leave', {})}
            >
              <Button size="small" danger disabled={disabled}>Chuyển đi</Button>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  return (
    <Modal
      title="Quản lý thành viên"
      open
      onCancel={onClose}
      width={820}
      closable={!operation}
      keyboard={!operation}
      maskClosable={!operation}
      footer={<Button onClick={onClose} disabled={Boolean(operation)}>Đóng</Button>}
    >
      {holder}
      <p>
        Phòng {contract.roomId?.roomNumber || '—'} ·{' '}
        {memberList.loading ? 'Đang tải thành viên' : currentMembers.length + '/' + (capacity ?? '—') + ' người đang ở'}
      </p>
      {memberList.error && (
        <Alert showIcon type="error" message={memberList.error} action={<Button size="small" onClick={memberList.reload}>Tải lại</Button>} />
      )}
      {active && (
        <div className="admin-core-members-controls">
          {tenants.error && (
            <Alert showIcon type="error" message={tenants.error} action={<Button size="small" onClick={tenants.reload}>Tải lại khách thuê</Button>} />
          )}
          {full ? (
            <p>Phòng đã đủ sức chứa.</p>
          ) : (
            <Form
              name="tv2-member"
              layout="vertical"
              form={form}
              onFinish={addMember}
              disabled={disabled || tenants.loading || Boolean(tenants.error)}
            >
              <Row gutter={10} align="bottom">
                <Col xs={24} sm={12}>
                  <Form.Item name="userId" label="Khách thuê ở ghép" rules={[{ required: true, message: 'Chọn khách thuê.' }]}>
                    <Select
                      showSearch
                      optionFilterProp="label"
                      loading={tenants.loading}
                      options={tenantChoices}
                      placeholder="Chọn khách chưa có phòng"
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Form.Item name="joinedAt" label="Ngày vào ở"><Input type="date" /></Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" loading={operation === 'add'}>Thêm người ở ghép</Button>
                  </Form.Item>
                </Col>
              </Row>
            </Form>
          )}
        </div>
      )}
      <Table
        rowKey="_id"
        size="small"
        dataSource={memberList.rows.map((member, index) => ({ ...member, _id: (memberId(member) || 'unknown') + '-' + index }))}
        columns={columns}
        loading={memberList.loading}
        scroll={{ x: 646 }}
        pagination={false}
        locale={{ emptyText: 'Chưa có thành viên.' }}
      />
    </Modal>
  );
}
