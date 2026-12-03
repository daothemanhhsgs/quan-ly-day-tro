import React, { useMemo, useState } from 'react';
import { Button, Checkbox, Form, Input, Modal, Popconfirm, Space, Table, Tag, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { AdminCollection, apiError, useAdminList } from '../../components/admin-core/AdminCollection';

function TenantForm({ tenant, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [sending, setSending] = useState(false);
  const [notify, holder] = message.useMessage();

  async function save(values) {
    if (sending) return;
    setSending(true);
    try {
      const body = {
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        cccd: values.cccd?.trim() ?? '',
      };
      const response = tenant
        ? await axiosClient.put('/tenants/' + tenant._id, body)
        : await axiosClient.post('/tenants', body);
      onSaved(response);
    } catch (error) {
      notify.error(apiError(error, 'Không thể lưu hồ sơ khách thuê.'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      title={tenant ? 'Sửa khách thuê' : 'Thêm khách thuê'}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Lưu khách thuê"
      cancelText="Hủy"
      confirmLoading={sending}
      cancelButtonProps={{ disabled: sending }}
      closable={!sending}
      maskClosable={!sending}
      keyboard={!sending}
    >
      {holder}
      <Form
        name="tv2-tenant"
        className="admin-core-form"
        form={form}
        layout="vertical"
        disabled={sending}
        onFinish={save}
        initialValues={tenant && {
          fullName: tenant.fullName,
          phone: tenant.phone,
          email: tenant.email,
          cccd: tenant.cccd,
        }}
      >
        <Form.Item name="fullName" label="Họ và tên" rules={[{ required: true, whitespace: true, message: 'Nhập họ và tên.' }]}>
          <Input autoComplete="name" />
        </Form.Item>
        <Form.Item name="phone" label="Số điện thoại" rules={[{ required: true, whitespace: true, message: 'Nhập số điện thoại.' }]}>
          <Input autoComplete="tel" inputMode="tel" />
        </Form.Item>
        <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Nhập địa chỉ email hợp lệ.' }]}>
          <Input autoComplete="email" type="email" />
        </Form.Item>
        <Form.Item name="cccd" label="CCCD">
          <Input autoComplete="off" inputMode="numeric" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function TenantsPage() {
  const [search, setSearch] = useState('');
  const [available, setAvailable] = useState(false);
  const [editor, setEditor] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [notify, holder] = message.useMessage();
  const filters = useMemo(() => ({
    search: search.trim() || undefined,
    availableOnly: available ? 'true' : undefined,
  }), [search, available]);
  const list = useAdminList('/tenants', 'tenants', filters);

  async function resetPassword(tenant) {
    if (resetting) return;
    setResetting(tenant._id);
    try {
      const response = await axiosClient.put('/tenants/' + tenant._id + '/reset-password', {});
      notify.success(response.message || 'Đã đặt lại mật khẩu.');
    } catch (error) {
      notify.error(apiError(error, 'Không thể đặt lại mật khẩu.'));
    } finally {
      setResetting(null);
    }
  }

  const columns = [
    { title: 'Khách thuê', dataIndex: 'fullName', width: 180, render: (value) => <strong>{value}</strong> },
    { title: 'Số điện thoại', dataIndex: 'phone', width: 135 },
    { title: 'Email', dataIndex: 'email', width: 200 },
    { title: 'CCCD', dataIndex: 'cccd', width: 130, render: (value) => value || '—' },
    {
      title: 'Phòng hiện tại', dataIndex: 'currentRoom', width: 136,
      render: (room) => room?.roomNumber ? <Tag color="blue">{room.roomNumber}</Tag> : <Tag>Chưa có phòng</Tag>,
    },
    {
      title: 'Thao tác', key: 'actions', width: 200,
      render: (_, tenant) => (
        <Space wrap size={5}>
          <Button size="small" aria-label={'Sửa khách thuê ' + tenant.fullName} onClick={() => setEditor(tenant)}>Sửa</Button>
          <Popconfirm
            title={'Đặt lại mật khẩu cho ' + tenant.fullName + '?'}
            description="Mật khẩu sẽ được đặt lại về 123456."
            okText="Đặt lại"
            cancelText="Hủy"
            onConfirm={() => resetPassword(tenant)}
          >
            <Button
              size="small"
              aria-label={'Reset mật khẩu ' + tenant.fullName}
              disabled={Boolean(resetting) && resetting !== tenant._id}
              loading={resetting === tenant._id}
            >
              Reset mật khẩu
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <AdminCollection
      title="Quản lý khách thuê"
      error={list.error}
      actions={(
        <Button type="primary" icon={<PlusOutlined />} aria-label="Thêm khách thuê" onClick={() => setEditor({})}>
          Thêm khách thuê
        </Button>
      )}
      filters={(
        <>
          <Input
            className="admin-core-filter-search"
            aria-label="Tìm khách thuê"
            placeholder="Tìm theo tên, số điện thoại hoặc CCCD"
            allowClear
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Checkbox checked={available} onChange={(event) => setAvailable(event.target.checked)}>
            Chỉ khách chưa có phòng
          </Checkbox>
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
        scroll={{ x: 970 }}
        pagination={{ pageSize: 12, hideOnSinglePage: true }}
        locale={{ emptyText: 'Chưa có khách thuê phù hợp.' }}
      />
      {editor && (
        <TenantForm
          tenant={editor._id ? editor : null}
          onClose={() => setEditor(null)}
          onSaved={(response) => {
            notify.success(response.message || 'Đã lưu hồ sơ khách thuê.');
            setEditor(null);
            list.reload();
          }}
        />
      )}
    </AdminCollection>
  );
}
