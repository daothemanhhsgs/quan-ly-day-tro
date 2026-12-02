import React, { useEffect, useState } from 'react';
import {
  Modal,
  Descriptions,
  Tag,
  Image,
  Button,
  Divider,
  Spin,
  Typography,
  Space,
  message,
} from 'antd';
import {
  PhoneOutlined,
  EnvironmentOutlined,
  UserOutlined,
  ExpandOutlined,
  CopyOutlined,
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';

const { Title, Text, Paragraph } = Typography;

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
).replace(/\/$/, '');

const getImageUrl = (path) => {
  if (!path) return 'https://placehold.co/800x500?text=Hinh+Anh+Phong+Tro';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
};

export default function RoomDetailModal({ roomId, open, onClose }) {
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    if (!open || !roomId) return;

    const fetchDetail = async () => {
      try {
        setLoading(true);
        // axiosClient đã bóc sẵn response.data -> res = { success, message, data: { room, pricing } }
        const res = await axiosClient.get(`/public/rooms/${roomId}`);
        setDetail(res.data);
      } catch (err) {
        message.error(err?.message || 'Không thể tải thông tin chi tiết phòng.');
        onClose();
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [open, roomId, onClose]);

  const room = detail?.room;
  const pricing = detail?.pricing || {};

  // Hỗ trợ linh hoạt tên trường trong config/pricing.js
  const electricPrice = pricing.electricPrice ?? pricing.electricityPrice ?? 3500;
  const waterPrice = pricing.waterPrice ?? 20000;
  const wifiFee = pricing.wifiFee ?? pricing.wifiPrice ?? 100000;
  const trashFee = pricing.trashFeePerPerson ?? pricing.trashFee ?? 30000;
  const landlordPhone =
    pricing.landlord?.phone || pricing.contactPhone || '0912345678';
  const landlordZalo =
    pricing.landlord?.zalo || pricing.contactZalo || landlordPhone;
  const landlordAddress =
    pricing.landlord?.address ||
    pricing.address ||
    'Số 10 Ngõ 96 Hoàng Quốc Việt, Cầu Giấy, Hà Nội';

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(landlordPhone);
    message.success(`Đã sao chép SĐT chủ trọ: ${landlordPhone}`);
  };

  return (
    <Modal
      title={room ? `Chi tiết Phòng ${room.roomNumber}` : 'Chi tiết phòng trống'}
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose}>
          Đóng
        </Button>,
        <Button
          key="copy"
          icon={<CopyOutlined />}
          onClick={handleCopyPhone}
          disabled={!room}
        >
          Sao chép SĐT: {landlordPhone}
        </Button>,
        <Button
          key="zalo"
          type="primary"
          icon={<PhoneOutlined />}
          href={`https://zalo.me/${landlordZalo}`}
          target="_blank"
          disabled={!room}
        >
          Liên hệ Zalo xem phòng
        </Button>,
      ]}
      width={760}
      destroyOnClose
    >
      {loading || !room ? (
        <div className="flex h-60 items-center justify-center">
          <Spin size="large" tip="Đang tải thông tin phòng..." />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Khu vực hình ảnh phòng */}
          {room.images && room.images.length > 0 ? (
            <Image.PreviewGroup>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {room.images.map((img, idx) => (
                  <Image
                    key={idx}
                    src={getImageUrl(img)}
                    alt={`Phòng ${room.roomNumber} - ${idx + 1}`}
                    className="!h-48 w-full rounded-lg object-cover"
                  />
                ))}
              </div>
            </Image.PreviewGroup>
          ) : (
            <img
              src={getImageUrl('')}
              alt="Chưa có ảnh phòng"
              className="h-52 w-full rounded-lg object-cover"
            />
          )}

          {/* Thông số cơ bản */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 p-4">
            <div>
              <Text type="secondary" className="block text-xs">
                Giá thuê hàng tháng
              </Text>
              <Title level={3} className="!mb-0 !text-blue-600">
                {Number(room.monthlyRent).toLocaleString('vi-VN')} đ/tháng
              </Title>
            </div>
            <Space size="large">
              <span>
                <EnvironmentOutlined className="mr-1 text-blue-500" />
                Tầng <strong>{room.floor}</strong>
              </span>
              <span>
                <ExpandOutlined className="mr-1 text-blue-500" />
                Diện tích: <strong>{room.area} m²</strong>
              </span>
              <span>
                <UserOutlined className="mr-1 text-blue-500" />
                Tối đa <strong>{room.maxOccupants} người</strong>
              </span>
            </Space>
          </div>

          {/* Mô tả & Tiện ích */}
          <div>
            <Title level={5}>Mô tả nội thất & Tiện ích phòng</Title>
            <Paragraph className="text-slate-600">
              {room.description ||
                'Phòng thoáng mát, sạch sẽ, đầy đủ thiết bị vệ sinh khép kín, giờ giấc tự do.'}
            </Paragraph>
            {room.amenities && room.amenities.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {room.amenities.map((item, idx) => (
                  <Tag color="blue" key={idx}>
                    {item}
                  </Tag>
                ))}
              </div>
            )}
          </div>

          <Divider className="!my-3" />

          {/* Bảng giá dịch vụ niêm yết */}
          <div>
            <Title level={5}>Bảng giá điện, nước & dịch vụ niêm yết</Title>
            <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
              <Descriptions.Item label="Giá điện">
                <strong>{Number(electricPrice).toLocaleString('vi-VN')} đ</strong> / kWh
              </Descriptions.Item>
              <Descriptions.Item label="Giá nước">
                <strong>{Number(waterPrice).toLocaleString('vi-VN')} đ</strong> / m³
              </Descriptions.Item>
              <Descriptions.Item label="Internet Wifi">
                <strong>{Number(wifiFee).toLocaleString('vi-VN')} đ</strong> / phòng / tháng
              </Descriptions.Item>
              <Descriptions.Item label="Phí vệ sinh / rác">
                <strong>{Number(trashFee).toLocaleString('vi-VN')} đ</strong> / người / tháng
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ dãy trọ" span={2}>
                {landlordAddress}
              </Descriptions.Item>
            </Descriptions>
          </div>
        </div>
      )}
    </Modal>
  );
}