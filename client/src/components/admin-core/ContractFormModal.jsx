import React, { useState } from 'react';
import { Alert, Col, Form, Input, InputNumber, Modal, Row, Select, message } from 'antd';
import dayjs from 'dayjs';
import axiosClient from '../../api/axiosClient';
import { apiError, formatMoney, useAdminList } from './AdminCollection';

const emptyRooms = Object.freeze({ status: 'AVAILABLE' });
export const availableTenants = Object.freeze({ availableOnly: 'true' });

export function tenantOptions(tenants) {
  return tenants.map((tenant) => ({
    value: tenant._id,
    label: tenant.phone ? tenant.fullName + ' · ' + tenant.phone : tenant.fullName,
  }));
}

export default function ContractFormModal({ onClose, onSaved }) {
  const [form] = Form.useForm();
  const [sending, setSending] = useState(false);
  const [notify, holder] = message.useMessage();
  const rooms = useAdminList('/rooms', 'rooms', emptyRooms);
  const tenants = useAdminList('/tenants', 'tenants', availableTenants);
  const selectedRoom = Form.useWatch('roomId', form);
  const representative = Form.useWatch('representativeId', form);
  const members = Form.useWatch('memberIds', form) ?? [];
  const room = rooms.rows.find((entry) => entry._id === selectedRoom);
  const options = tenantOptions(tenants.rows);
  const error = rooms.error || tenants.error;

  async function createContract(values) {
    if (sending) return;
    setSending(true);
    try {
      const response = await axiosClient.post('/contracts', { ...values, deposit: values.deposit ?? 0 });
      onSaved(response);
    } catch (error) {
      notify.error(apiError(error, 'Không thể tạo hợp đồng.'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      title="Tạo hợp đồng mới"
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Tạo hợp đồng"
      cancelText="Hủy"
      confirmLoading={sending}
      okButtonProps={{ disabled: rooms.loading || tenants.loading || Boolean(error) }}
      cancelButtonProps={{ disabled: sending }}
      closable={!sending}
      maskClosable={!sending}
      keyboard={!sending}
      width={680}
    >
      {holder}
      {error && <Alert type="error" showIcon message={error} />}
      <Form
        name="tv2-contract"
        form={form}
        className="admin-core-form"
        layout="vertical"
        disabled={sending}
        onFinish={createContract}
        initialValues={{
          startDate: dayjs().format('YYYY-MM-DD'),
          endDate: dayjs().add(1, 'year').format('YYYY-MM-DD'),
          memberIds: [],
          deposit: 0,
        }}
      >
        <Form.Item name="roomId" label="Phòng" rules={[{ required: true, message: 'Chọn một phòng còn trống.' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            loading={rooms.loading}
            placeholder="Chọn phòng còn trống"
            options={rooms.rows.filter((entry) => !entry.hasActiveContract).map((entry) => ({
              value: entry._id,
              label: entry.roomNumber + ' · Tối đa ' + entry.maxOccupants + ' người · ' + formatMoney(entry.monthlyRent),
            }))}
          />
        </Form.Item>
        <Form.Item name="representativeId" label="Người đại diện" rules={[{ required: true, message: 'Chọn người đại diện.' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            loading={tenants.loading}
            placeholder="Chọn khách thuê chưa có phòng"
            options={options.filter((option) => !members.includes(option.value))}
          />
        </Form.Item>
        <Form.Item
          name="memberIds"
          label="Thành viên ở ghép"
          dependencies={['roomId']}
          extra={room && 'Sức chứa tối đa ' + room.maxOccupants + ' người, tính cả người đại diện.'}
          rules={[{
            validator: (_, selected) => room && (selected?.length ?? 0) + 1 > room.maxOccupants
              ? Promise.reject(new Error('Số thành viên vượt quá sức chứa của phòng.'))
              : Promise.resolve(),
          }]}
        >
          <Select
            mode="multiple"
            showSearch
            optionFilterProp="label"
            loading={tenants.loading}
            placeholder="Chọn thành viên nếu có"
            options={options.filter((option) => option.value !== representative)}
          />
        </Form.Item>
        <Row gutter={14}>
          <Col xs={24} sm={12}>
            <Form.Item name="startDate" label="Ngày bắt đầu" rules={[{ required: true, message: 'Chọn ngày bắt đầu.' }]}>
              <Input type="date" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="endDate"
              label="Ngày kết thúc"
              dependencies={['startDate']}
              rules={[
                { required: true, message: 'Chọn ngày kết thúc.' },
                ({ getFieldValue }) => ({
                  validator: (_, end) => !end || !getFieldValue('startDate') || end > getFieldValue('startDate')
                    ? Promise.resolve()
                    : Promise.reject(new Error('Ngày kết thúc phải sau ngày bắt đầu.')),
                }),
              ]}
            >
              <Input type="date" />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="deposit" label="Tiền cọc">
          <InputNumber className="admin-core-full-width" min={0} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
