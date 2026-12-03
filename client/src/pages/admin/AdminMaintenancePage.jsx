import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Image,
  Select,
  Skeleton,
  Table,
  Tag,
  message,
} from 'antd';
import { EditOutlined, ToolOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import MaintenanceStatusTag from '../../components/tenant-dashboard/MaintenanceStatusTag';
import MaintenanceUpdateModal from '../../components/tenant-dashboard/MaintenanceUpdateModal';
import PortalPage from '../../components/tenant-dashboard/PortalPage';
import {
  formatDate,
  getApiErrorMessage,
  getImageUrl,
} from '../../components/tenant-dashboard/portalUtils';

const statusOptions = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'PENDING', label: 'Chờ xử lý' },
  { value: 'IN_PROGRESS', label: 'Đang xử lý' },
  { value: 'DONE', label: 'Đã hoàn tất' },
];

export default function AdminMaintenancePage() {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadRequests = useCallback(async (status) => {
    const params = status && status !== 'ALL' ? { status } : {};
    const response = await axiosClient.get('/maintenance', { params });
    setRequests(response.data || []);
    setError('');
  }, []);

  useEffect(() => {
    let active = true;
    const params = filter !== 'ALL' ? { status: filter } : {};
    axiosClient
      .get('/maintenance', { params })
      .then((response) => {
        if (active) setRequests(response.data || []);
      })
      .catch((requestError) => {
        if (active) {
          const errorMessage = getApiErrorMessage(
            requestError,
            'Không thể tải danh sách yêu cầu.'
          );
          setError(errorMessage);
          message.error(errorMessage);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  const updateRequest = async (values) => {
    setSaving(true);
    try {
      await axiosClient.put(
        `/maintenance/${selectedRequest._id}/status`,
        values
      );
      message.success('Đã cập nhật tiến độ yêu cầu.');
      setSelectedRequest(null);
      await loadRequests(filter);
    } catch (requestError) {
      message.error(
        getApiErrorMessage(requestError, 'Không thể cập nhật yêu cầu.')
      );
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      title: 'Yêu cầu',
      dataIndex: 'title',
      key: 'title',
      width: 220,
      render: (title, request) => (
        <div>
          <p className="mb-1 font-semibold text-slate-800">{title}</p>
          <p className="m-0 line-clamp-2 text-xs text-slate-500">
            {request.description}
          </p>
        </div>
      ),
    },
    {
      title: 'Phòng',
      key: 'room',
      render: (_, request) => (
        <span>
          {request.roomId?.roomNumber
            ? `Phòng ${request.roomId.roomNumber}`
            : '—'}
          {request.roomId?.floor ? ` · Tầng ${request.roomId.floor}` : ''}
        </span>
      ),
    },
    {
      title: 'Người gửi',
      key: 'tenant',
      render: (_, request) => (
        <div>
          <p className="mb-1">{request.tenantId?.fullName || '—'}</p>
          <p className="m-0 text-xs text-slate-500">
            {request.tenantId?.phone || ''}
          </p>
        </div>
      ),
    },
    {
      title: 'Ảnh',
      key: 'images',
      render: (_, request) =>
        request.images?.length ? (
          <Image.PreviewGroup>
            <div className="flex gap-1">
              {request.images.slice(0, 3).map((image) => (
                <Image
                  key={image}
                  src={getImageUrl(image)}
                  alt="Ảnh hiện trạng"
                  width={42}
                  height={42}
                  className="rounded object-cover"
                />
              ))}
            </div>
          </Image.PreviewGroup>
        ) : (
          <span className="text-slate-400">Không có</span>
        ),
    },
    {
      title: 'Ngày gửi',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: formatDate,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <MaintenanceStatusTag status={status} />,
    },
    {
      title: 'Phản hồi',
      dataIndex: 'adminNote',
      key: 'adminNote',
      ellipsis: true,
      render: (note) => note || <span className="text-slate-400">Chưa có</span>,
    },
    {
      title: '',
      key: 'action',
      fixed: 'right',
      render: (_, request) => (
        <Button
          type="link"
          icon={<EditOutlined />}
          disabled={request.status === 'DONE' || request.status === 'RESOLVED'}
          onClick={() => setSelectedRequest(request)}
        >
          Cập nhật
        </Button>
      ),
    },
  ];

  return (
    <PortalPage
      title="Quản lý sự cố"
      description="Tiếp nhận yêu cầu sửa chữa và phản hồi tiến độ cho khách thuê."
      icon={<ToolOutlined />}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-semibold text-slate-900">
            Danh sách yêu cầu
          </h2>
          <p className="mb-0 mt-1 text-sm text-slate-500">
            {requests.length} yêu cầu
          </p>
        </div>
        <Select
          value={filter}
          options={statusOptions}
          onChange={setFilter}
          className="w-52"
          aria-label="Lọc trạng thái yêu cầu"
        />
      </div>
      {error && (
        <Alert className="mb-4" type="error" showIcon message={error} />
      )}
      {loading ? (
        <Skeleton active paragraph={{ rows: 7 }} />
      ) : (
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={requests}
          pagination={{ pageSize: 8, hideOnSinglePage: true }}
          scroll={{ x: 1100 }}
        />
      )}
      <MaintenanceUpdateModal
        request={selectedRequest}
        onCancel={() => setSelectedRequest(null)}
        onSubmit={updateRequest}
        saving={saving}
      />
    </PortalPage>
  );
}
