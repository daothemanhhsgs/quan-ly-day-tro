import { useEffect } from 'react';
import { Form, Input, Modal, Select } from 'antd';
import MaintenanceStatusTag from './MaintenanceStatusTag';

const statusLabels = {
  PENDING: 'Chờ xử lý',
  IN_PROGRESS: 'Đang xử lý',
  DONE: 'Đã hoàn tất',
  RESOLVED: 'Đã hoàn tất',
};

export default function MaintenanceUpdateModal({
  request,
  onCancel,
  onSubmit,
  saving,
}) {
  const [form] = Form.useForm();

  useEffect(() => {
    if (request) {
      form.setFieldsValue({
        status:
          request.status === 'PENDING'
            ? 'IN_PROGRESS'
            : request.status === 'IN_PROGRESS'
              ? 'DONE'
              : request.status,
        adminNote: request.adminNote || '',
      });
    } else {
      form.resetFields();
    }
  }, [form, request]);

  if (!request) return null;

  const choices =
    request.status === 'PENDING'
      ? ['IN_PROGRESS']
      : request.status === 'IN_PROGRESS'
        ? ['DONE']
        : [request.status];

  return (
    <Modal
      title="Cập nhật yêu cầu sửa chữa"
      open={Boolean(request)}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText="Lưu cập nhật"
      cancelText="Hủy"
      confirmLoading={saving}
      destroyOnClose
    >
      <div className="mb-4 rounded-lg bg-slate-50 p-3">
        <p className="mb-1 font-semibold">{request.title}</p>
        <p className="mb-2 whitespace-pre-wrap text-sm text-slate-600">
          {request.description}
        </p>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <span>Hiện tại:</span>
          <MaintenanceStatusTag status={request.status} />
        </div>
      </div>
      <Form
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        preserve={false}
      >
        <Form.Item
          name="status"
          label="Trạng thái"
          rules={[{ required: true, message: 'Vui lòng chọn trạng thái.' }]}
        >
          <Select
            options={choices.map((status) => ({
              value: status,
              label: statusLabels[status] || status,
            }))}
          />
        </Form.Item>
        <Form.Item name="adminNote" label="Ghi chú phản hồi khách thuê">
          <Input.TextArea rows={4} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}
