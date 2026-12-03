import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  Col,
  Empty,
  InputNumber,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  ExpandOutlined,
  HomeOutlined,
  LoginOutlined,
  PhoneOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  UserOutlined,
  WifiOutlined,
} from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import RoomDetailModal from './RoomDetailModal';

const { Title, Text, Paragraph } = Typography;

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
).replace(/\/$/, '');

const getImageUrl = (path) => {
  if (!path) return 'https://placehold.co/600x400?text=Phong+Trong';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
};

const commonAmenities = [
  {
    icon: <WifiOutlined className="text-xl text-blue-600" />,
    title: 'Wifi tốc độ cao',
    desc: 'Cáp quang riêng từng tầng, ổn định học tập & làm việc',
  },
  {
    icon: <SafetyCertificateOutlined className="text-xl text-green-600" />,
    title: 'Camera & Khóa vân tay',
    desc: 'Giám sát an ninh 24/7, ra vào bằng vân tay an toàn',
  },
  {
    icon: <CarOutlined className="text-xl text-orange-500" />,
    title: 'Nhà xe tầng 1 rộng rãi',
    desc: 'Chỗ để xe miễn phí, có hệ thống PCCC đạt chuẩn',
  },
  {
    icon: <ClockCircleOutlined className="text-xl text-purple-600" />,
    title: 'Giờ giấc tự do',
    desc: 'Không chung chủ, thoải mái tiếp bạn bè đúng nội quy',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  // Bộ lọc tìm kiếm
  const [floor, setFloor] = useState(undefined);
  const [minPrice, setMinPrice] = useState(null);
  const [maxPrice, setMaxPrice] = useState(null);

  // State điều khiển Modal chi tiết phòng
  const [selectedRoomId, setSelectedRoomId] = useState(null);

  const fetchRooms = async (customFilters = {}) => {
    try {
      setLoading(true);
      const params = {};
      if (customFilters.floor !== undefined && customFilters.floor !== null) {
        params.floor = customFilters.floor;
      }
      if (customFilters.minPrice !== undefined && customFilters.minPrice !== null) {
        params.minPrice = customFilters.minPrice;
      }
      if (customFilters.maxPrice !== undefined && customFilters.maxPrice !== null) {
        params.maxPrice = customFilters.maxPrice;
      }

      const res = await axiosClient.get('/public/rooms', { params });
      setRooms(res.data || []);
    } catch (err) {
      message.error(err?.message || 'Không thể tải danh sách phòng trống.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleFilter = () => {
    if (minPrice && maxPrice && minPrice > maxPrice) {
      return message.warning('Giá tối thiểu không được lớn hơn giá tối đa.');
    }
    fetchRooms({ floor, minPrice, maxPrice });
  };

  const handleReset = () => {
    setFloor(undefined);
    setMinPrice(null);
    setMaxPrice(null);
    fetchRooms({});
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* 1. Thanh điều hướng trên cùng (Header) */}
      <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur shadow-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 text-blue-600">
            <HomeOutlined className="text-2xl" />
            <span className="text-lg font-bold tracking-tight text-slate-800">
              DÃY TRỌ XANH
            </span>
          </Link>

          <Space>
            <a
              href="tel:0912345678"
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 mr-3"
            >
              <PhoneOutlined /> Hotline: 0912.345.678
            </a>

            {user ? (
              <Link
                to={
                  user.role === 'ADMIN' ? '/admin/dashboard' : '/tenant/my-room'
                }
              >
                <Button type="primary">
                  {user.role === 'ADMIN'
                    ? 'Vào trang Quản trị'
                    : 'Vào Phòng của tôi'}
                </Button>
              </Link>
            ) : (
              <Link to="/login">
                <Button type="primary" icon={<LoginOutlined />}>
                  Đăng nhập
                </Button>
              </Link>
            )}
          </Space>
        </div>
      </header>

      {/* 2. Hero Banner giới thiệu dãy trọ */}
      <section className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 py-14 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <div className="max-w-2xl">
            <Tag color="gold" className="mb-3 font-semibold">
              CHO THUÊ PHÒNG TRỌ CHÍNH CHỦ — HỖ TRỢ Ở GHÉP
            </Tag>
            <Title level={1} className="!mb-3 !text-3xl sm:!text-4xl !text-white">
              Không gian sống văn minh, tiện nghi ngay trung tâm
            </Title>
            <Paragraph className="!text-blue-100 !text-base mb-6">
              Hệ thống phòng khép kín sạch sẽ, đầy đủ điều hòa, nóng lạnh, máy giặt
              chung, hỗ trợ đăng ký tạm trú và quản lý hóa đơn minh bạch qua ứng
              dụng.
            </Paragraph>
            <div className="flex flex-wrap gap-4 text-sm text-blue-50">
              <span>
                <EnvironmentOutlined className="mr-1.5" />
                Số 10 Ngõ 96 Hoàng Quốc Việt, Cầu Giấy, Hà Nội
              </span>
              <span>
                <PhoneOutlined className="mr-1.5" />
                Zalo / SĐT Chủ trọ: <strong>0912 345 678</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Danh sách tiện ích chung */}
      <section className="mx-auto -mt-7 w-full max-w-6xl px-4">
        <Row gutter={[16, 16]}>
          {commonAmenities.map((item, idx) => (
            <Col xs={24} sm={12} lg={6} key={idx}>
              <Card className="h-full rounded-xl shadow-sm border-slate-100">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-slate-100 p-2.5">{item.icon}</div>
                  <div>
                    <div className="font-semibold text-slate-800">{item.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {item.desc}
                    </div>
                  </div>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      {/* 4. Bộ lọc & Danh sách phòng đang trống */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Title level={3} className="!mb-1">
              Danh sách phòng đang trống
            </Title>
            <Text type="secondary">
              Chỉ hiển thị các phòng sẵn sàng bàn giao ngay (Trạng thái: Trống)
            </Text>
          </div>
          <Tag color="green" className="w-fit px-3 py-1 text-sm">
            <CheckCircleOutlined className="mr-1" />
            Hiện còn <strong>{rooms.length}</strong> phòng trống
          </Tag>
        </div>

        {/* Thanh bộ lọc nhanh */}
        <Card className="mb-8 rounded-xl shadow-sm">
          <Row gutter={[16, 12]} align="bottom">
            <Col xs={24} sm={6}>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Chọn tầng
              </label>
              <Select
                allowClear
                placeholder="Tất cả các tầng"
                value={floor}
                onChange={(val) => setFloor(val)}
                className="w-full"
                options={[
                  { value: 1, label: 'Tầng 1' },
                  { value: 2, label: 'Tầng 2' },
                  { value: 3, label: 'Tầng 3' },
                  { value: 4, label: 'Tầng 4' },
                  { value: 5, label: 'Tầng 5' },
                ]}
              />
            </Col>

            <Col xs={12} sm={6}>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Giá từ (VNĐ)
              </label>
              <InputNumber
                min={0}
                step={500000}
                placeholder="vd: 2.000.000"
                value={minPrice}
                onChange={(val) => setMinPrice(val)}
                formatter={(val) =>
                  `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
                }
                parser={(val) => val.replace(/\./g, '')}
                className="w-full"
              />
            </Col>

            <Col xs={12} sm={6}>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Giá đến (VNĐ)
              </label>
              <InputNumber
                min={0}
                step={500000}
                placeholder="vd: 4.500.000"
                value={maxPrice}
                onChange={(val) => setMaxPrice(val)}
                formatter={(val) =>
                  `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
                }
                parser={(val) => val.replace(/\./g, '')}
                className="w-full"
              />
            </Col>

            <Col xs={24} sm={6}>
              <Space className="w-full">
                <Button
                  type="primary"
                  icon={<SearchOutlined />}
                  onClick={handleFilter}
                >
                  Lọc phòng
                </Button>
                <Button icon={<ReloadOutlined />} onClick={handleReset}>
                  Đặt lại
                </Button>
              </Space>
            </Col>
          </Row>
        </Card>

        {/* Lưới thẻ phòng trống */}
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <Spin size="large" tip="Đang tải danh sách phòng trống..." />
          </div>
        ) : rooms.length === 0 ? (
          <Card className="py-10">
            <Empty description="Không tìm thấy phòng trống phù hợp với điều kiện lọc." />
          </Card>
        ) : (
          <Row gutter={[20, 20]}>
            {rooms.map((room) => (
              <Col xs={24} sm={12} lg={8} key={room._id}>
                <Card
                  hoverable
                  className="h-full overflow-hidden rounded-2xl shadow-sm transition-all hover:shadow-md flex flex-col"
                  cover={
                    <div className="relative h-52 overflow-hidden bg-slate-200">
                      <img
                        alt={`Phòng ${room.roomNumber}`}
                        src={getImageUrl(room.images?.[0])}
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                      <Tag
                        color="green"
                        className="!absolute left-3 top-3 !m-0 font-semibold shadow"
                      >
                        Còn trống
                      </Tag>
                      <Tag
                        color="geekblue"
                        className="!absolute right-3 top-3 !m-0 font-medium shadow"
                      >
                        Tầng {room.floor}
                      </Tag>
                    </div>
                  }
                  onClick={() => setSelectedRoomId(room._id)}
                >
                  <div className="flex items-baseline justify-between mb-2">
                    <Title level={4} className="!mb-0">
                      Phòng {room.roomNumber}
                    </Title>
                    <span className="text-lg font-bold text-blue-600">
                      {Number(room.monthlyRent).toLocaleString('vi-VN')} đ
                      <span className="text-xs font-normal text-slate-400">
                        /tháng
                      </span>
                    </span>
                  </div>

                  <div className="mb-3 flex items-center gap-4 text-sm text-slate-600">
                    <span>
                      <ExpandOutlined className="mr-1 text-slate-400" />
                      {room.area} m²
                    </span>
                    <span>
                      <UserOutlined className="mr-1 text-slate-400" />
                      Tối đa {room.maxOccupants} người
                    </span>
                  </div>

                  {/* Tags tiện ích */}
                  <div className="mb-4 min-h-[28px] flex flex-wrap gap-1">
                    {(room.amenities || []).slice(0, 3).map((item, idx) => (
                      <Tag key={idx} className="text-xs">
                        {item}
                      </Tag>
                    ))}
                    {(room.amenities || []).length > 3 && (
                      <Tag className="text-xs">
                        +{room.amenities.length - 3}
                      </Tag>
                    )}
                  </div>

                  <Button type="primary" ghost block>
                    Xem chi tiết & Bảng giá
                  </Button>
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t bg-white py-6 text-center text-sm text-slate-500">
        Hệ thống Quản lý Dãy trọ &copy; {new Date().getFullYear()} — Hỗ trợ thuê
        phòng & ở ghép minh bạch
      </footer>

      {/* Modal xem chi tiết phòng */}
      <RoomDetailModal
        roomId={selectedRoomId}
        open={!!selectedRoomId}
        onClose={() => setSelectedRoomId(null)}
      />
    </div>
  );
}