import React, { useState } from 'react';
import { Col, Form, Image, Input, InputNumber, Modal, Row, Select, Upload, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { apiError, formatMoney, ROOM_STATUS } from './AdminCollection';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function roomPhotoUrl(photo) {
  if (typeof photo !== 'string' || !photo) return undefined;
  try {
    const base = new URL(axiosClient.defaults.baseURL, window.location.origin);
    const url = new URL(photo, base);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export default function RoomFormModal({ room, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [sending, setSending] = useState(false);
  const [fileList, setFileList] = useState([]);
  const [notify, holder] = message.useMessage();
  const editing = Boolean(room);
  const occupied = room?.hasActiveContract === true;
  const minCapacity = Math.max(1, room?.currentOccupants ?? 0);
  const photos = (room?.images ?? []).map(roomPhotoUrl).filter(Boolean);
  const initialStatus = room?.status ?? 'AVAILABLE';
  const statuses = ['AVAILABLE', 'MAINTENANCE'];
  if (initialStatus === 'OCCUPIED') statuses.push('OCCUPIED');

  function validatePhoto(file) {
    if (!PHOTO_TYPES.includes(file.type) || file.size > MAX_PHOTO_BYTES) {
      notify.warning('Chọn ảnh JPG, PNG hoặc WebP dung lượng tối đa 5 MB.');
      return Upload.LIST_IGNORE;
    }
    return false;
  }

  async function save(values) {
    if (sending) return;
    const payload = { ...values, amenities: values.amenities ?? [] };
    if (editing) {
      for (const field of Object.keys(payload)) {
        if (!form.isFieldTouched(field)) delete payload[field];
      }
      if (occupied || values.status === initialStatus) delete payload.status;
      if (!fileList.length && !Object.keys(payload).length) {
        onClose();
        return;
      }
    }
    setSending(true);
    try {
      const method = editing ? 'put' : 'post';
      const url = editing ? '/rooms/' + room._id : '/rooms';
      let response;
      if (fileList.length) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          if (value !== undefined) {
            formData.append(key, key === 'amenities' ? JSON.stringify(value) : value);
          }
        });
        fileList.forEach((entry) => formData.append('images', entry.originFileObj ?? entry));
        response = await axiosClient[method](url, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        response = await axiosClient[method](url, payload);
      }
      onSaved(response);
    } catch (error) {
      notify.error(apiError(error, 'Không thể lưu thông tin phòng.'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      title={editing ? 'Sửa phòng ' + room.roomNumber : 'Thêm phòng'}
      open
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Lưu phòng"
      cancelText="Hủy"
      confirmLoading={sending}
      cancelButtonProps={{ disabled: sending }}
      closable={!sending}
      maskClosable={!sending}
      keyboard={!sending}
      width={680}
    >
      {holder}
      <Form
        name="tv2-room"
        className="admin-core-form"
        form={form}
        layout="vertical"
        onFinish={save}
        disabled={sending}
        initialValues={{
          roomNumber: room?.roomNumber,
          floor: room?.floor,
          area: room?.area,
          monthlyRent: room?.monthlyRent ?? room?.price,
          maxOccupants: room?.maxOccupants ?? 2,
          status: occupied ? 'OCCUPIED' : initialStatus,
          description: room?.description,
          amenities: room?.amenities ?? [],
        }}
      >
        <Row gutter={14}>
          <Col xs={24} sm={12}>
            <Form.Item name="roomNumber" label="Số phòng" rules={[{ required: true, whitespace: true, message: 'Nhập số phòng.' }]}>
              <Input autoComplete="off" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="floor" label="Tầng" rules={[{ required: true, message: 'Nhập tầng.' }]}>
              <InputNumber className="admin-core-full-width" min={1} precision={0} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="area" label="Diện tích (m²)" rules={[{ required: true, message: 'Nhập diện tích phòng.' }]}>
              <InputNumber className="admin-core-full-width" min={5} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="monthlyRent"
              label="Giá thuê (đồng/tháng)"
              rules={[{ required: true, message: 'Nhập giá thuê.' }]}
              extra={editing && formatMoney(room.monthlyRent ?? room.price) + ' / tháng'}
            >
              <InputNumber className="admin-core-full-width" min={0.01} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="maxOccupants" label="Sức chứa tối đa" rules={[{ required: true, message: 'Nhập sức chứa tối đa.' }]}>
              <InputNumber className="admin-core-full-width" min={minCapacity} precision={0} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="status" label="Trạng thái">
              <Select
                options={(occupied ? ['OCCUPIED'] : statuses).map((value) => ({
                  value, label: ROOM_STATUS[value].text, disabled: value === 'OCCUPIED' && !occupied,
                }))}
                disabled={occupied}
              />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="amenities" label="Tiện ích">
          <Select mode="tags" tokenSeparators={[',']} placeholder="Nhập tiện ích rồi nhấn Enter" />
        </Form.Item>
        <Form.Item name="description" label="Mô tả">
          <Input.TextArea rows={2} />
        </Form.Item>
        {photos.length > 0 && (
          <div className="admin-core-room-existing">
            <span>Ảnh hiện tại</span>
            <Image.PreviewGroup>
              {photos.map((url, index) => (
                <Image key={url} src={url} width={54} height={43} alt={'Ảnh phòng hiện tại ' + (index + 1)} />
              ))}
            </Image.PreviewGroup>
          </div>
        )}
        <Form.Item
          label="Ảnh phòng"
          extra={photos.length
            ? 'Ảnh mới sẽ thay bộ ảnh hiện tại. Tối đa 5 ảnh JPG, PNG hoặc WebP, mỗi ảnh tối đa 5 MB.'
            : 'Tối đa 5 ảnh JPG, PNG hoặc WebP, mỗi ảnh tối đa 5 MB.'}
        >
          <Upload
            name="room-images"
            aria-label="Ảnh phòng"
            listType="picture-card"
            accept="image/jpeg,image/png,image/webp"
            multiple
            maxCount={5}
            beforeUpload={validatePhoto}
            fileList={fileList}
            onChange={({ fileList: files }) => setFileList(files)}
          >
            {fileList.length < 5 && <span><PlusOutlined /> Chọn ảnh</span>}
          </Upload>
        </Form.Item>
      </Form>
    </Modal>
  );
}
