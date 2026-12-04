import React, { useMemo, useState } from 'react';
import { Button, Image, Input, InputNumber, Popconfirm, Select, Space, Table, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import { AdminCollection, apiError, formatMoney, ROOM_STATUS, RoomStatus, useAdminList } from '../../components/admin-core/AdminCollection';
import RoomFormModal, { roomPhotoUrl } from '../../components/admin-core/RoomFormModal';

const statusOptions = Object.entries(ROOM_STATUS).map(([value, { text }]) => ({ label: text, value }));

export default function RoomsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(undefined);
  const [floor, setFloor] = useState(null);
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notify, holder] = message.useMessage();
  const filters = useMemo(() => ({ status, floor: floor ?? undefined, search: search.trim() || undefined }), [status, floor, search]);
  const list = useAdminList('/rooms', 'rooms', filters);

  async function removeRoom(room) {
    if (deleting) return;
    setDeleting(room._id);
    try {
      const response = await axiosClient.delete('/rooms/' + room._id);
      notify.success(response.message || 'Đã xóa phòng.');
      list.reload();
    } catch (error) {
      notify.error(apiError(error, 'Không thể xóa phòng.'));
    } finally {
      setDeleting(null);
    }
  }

  const columns = [
    {
      title: 'Số phòng', dataIndex: 'roomNumber', width: 152,
      render: (value, room) => {
        const photo = roomPhotoUrl(room.images?.[0]);
        return (
          <span className="admin-core-room-label">
            {photo && <Image src={photo} width={42} height={32} alt={'Phòng ' + value} />}
            <strong>{value}</strong>
          </span>
        );
      },
    },
    { title: 'Tầng', dataIndex: 'floor', width: 75 },
    { title: 'Diện tích', dataIndex: 'area', width: 90, render: (value) => value + ' m²' },
    {
      title: 'Giá thuê/tháng', dataIndex: 'monthlyRent', width: 148, align: 'right',
      render: (value, room) => formatMoney(value ?? room.price),
    },
    {
      title: 'Số người đang ở', dataIndex: 'currentOccupants', width: 145,
      render: (value, room) => <strong>{value ?? 0}/{room.maxOccupants} người</strong>,
    },
    { title: 'Trạng thái', dataIndex: 'status', width: 115, render: (value) => <RoomStatus status={value} /> },
    {
      title: 'Thao tác', key: 'actions', width: 150,
      render: (_, room) => (
        <Space>
          <Button size="small" aria-label={'Sửa phòng ' + room.roomNumber} onClick={() => setEditor(room)}>Sửa</Button>
          <Popconfirm
            title={'Xóa phòng ' + room.roomNumber + '?'}
            description="Phòng sẽ được gỡ khỏi danh sách. Hợp đồng và hóa đơn cũ vẫn được lưu."
            okText="Xóa"
            okButtonProps={{ danger: true }}
            cancelText="Hủy"
            onConfirm={() => removeRoom(room)}
          >
            <Button
              size="small"
              danger
              aria-label={'Xóa phòng ' + room.roomNumber}
              disabled={room.hasActiveContract || room.status === 'OCCUPIED' || (Boolean(deleting) && deleting !== room._id)}
              loading={deleting === room._id}
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <AdminCollection
      title="Quản lý phòng"
      error={list.error}
      actions={<Button type="primary" icon={<PlusOutlined />} aria-label="Thêm phòng" onClick={() => setEditor({})}>Thêm phòng</Button>}
      filters={(
        <>
          <Input
            className="admin-core-filter-search"
            aria-label="Tìm phòng"
            placeholder="Tìm theo số phòng hoặc tiện ích"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            allowClear
          />
          <Select
            className="admin-core-filter-status"
            aria-label="Lọc trạng thái phòng"
            placeholder="Tất cả trạng thái"
            options={statusOptions}
            value={status}
            onChange={setStatus}
            allowClear
          />
          <InputNumber
            className="admin-core-filter-floor"
            aria-label="Lọc theo tầng"
            min={1}
            precision={0}
            placeholder="Tầng"
            value={floor}
            onChange={setFloor}
          />
          {list.error && <Button onClick={list.reload}>Tải lại</Button>}
        </>
      )}
    >
      {holder}
      <Table
        columns={columns}
        dataSource={list.rows}
        rowKey="_id"
        loading={list.loading}
        scroll={{ x: 890 }}
        pagination={{ pageSize: 12, hideOnSinglePage: true }}
        locale={{ emptyText: 'Chưa có phòng phù hợp.' }}
      />
      {editor && (
        <RoomFormModal
          room={editor._id ? editor : null}
          onClose={() => setEditor(null)}
          onSaved={(response) => {
            notify.success(response.message || 'Đã lưu phòng.');
            setEditor(null);
            list.reload();
          }}
        />
      )}
    </AdminCollection>
  );
}
