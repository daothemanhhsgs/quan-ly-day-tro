import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Descriptions,
  Empty,
  Skeleton,
  Tag,
  message,
} from 'antd';
import { HomeOutlined, UserOutlined } from '@ant-design/icons';
import axiosClient from '../../api/axiosClient';
import PortalPage from '../../components/tenant-dashboard/PortalPage';
import {
  formatDate,
  formatMoney,
  getApiErrorMessage,
} from '../../components/tenant-dashboard/portalUtils';

const noContractMessage =
  'Bạn hiện chưa có hợp đồng thuê phòng nào đang hiệu lực';

export default function MyRoomPage() {
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    axiosClient
      .get('/tenant/my-room')
      .then((response) => {
        if (active) setContract(response.data || null);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            getApiErrorMessage(requestError, 'Không thể tải thông tin phòng.')
          );
          message.error(
            getApiErrorMessage(requestError, 'Không thể tải thông tin phòng.')
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const room = contract?.roomId;
  const activeTenants = (contract?.tenants || []).filter(
    (tenant) => tenant.status === 'ACTIVE'
  );

  return (
    <PortalPage
      title="Phòng của tôi"
      description="Thông tin hợp đồng và những người đang ở cùng phòng."
      icon={<HomeOutlined />}
    >
      {loading ? (
        <Skeleton active paragraph={{ rows: 5 }} />
      ) : error ? (
        <Alert type="error" showIcon message={error} />
      ) : !contract ? (
        <Empty description={noContractMessage} />
      ) : (
        <div className="space-y-8">
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="mb-1 text-sm text-slate-500">Phòng đang thuê</p>
                <h2 className="m-0 text-2xl font-bold text-slate-900">
                  Phòng {room?.roomNumber || '—'}
                </h2>
              </div>
              <Tag color="green" className="m-0 px-3 py-1 text-sm">
                Hợp đồng hiệu lực
              </Tag>
            </div>
            <Descriptions
              bordered
              size="small"
              column={{ xs: 1, sm: 2, lg: 3 }}
              items={[
                {
                  key: 'floor',
                  label: 'Tầng',
                  children: room?.floor ?? '—',
                },
                {
                  key: 'rent',
                  label: 'Giá thuê hàng tháng',
                  children: formatMoney(contract.monthlyRent ?? room?.monthlyRent),
                },
                {
                  key: 'deposit',
                  label: 'Tiền cọc',
                  children: formatMoney(contract.deposit),
                },
                {
                  key: 'start',
                  label: 'Ngày bắt đầu',
                  children: formatDate(contract.startDate),
                },
                {
                  key: 'end',
                  label: 'Ngày kết thúc',
                  children: formatDate(contract.endDate),
                },
                {
                  key: 'area',
                  label: 'Diện tích',
                  children: room?.area ? `${room.area} m²` : '—',
                },
              ]}
            />
            {room?.description && (
              <p className="mb-0 mt-4 text-slate-600">{room.description}</p>
            )}
          </section>

          <section>
            <div className="mb-4 flex items-center gap-2">
              <UserOutlined className="text-blue-600" />
              <h2 className="m-0 text-lg font-semibold text-slate-900">
                Bạn cùng phòng
              </h2>
              <Tag>{activeTenants.length} thành viên</Tag>
            </div>
            {activeTenants.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {activeTenants.map((tenant) => (
                  <div
                    key={tenant.userId?._id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4"
                  >
                    <Avatar size={44} icon={<UserOutlined />} />
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 truncate font-semibold text-slate-800">
                        {tenant.userId?.fullName || 'Khách thuê'}
                      </p>
                      <p className="m-0 text-sm text-slate-500">
                        {tenant.userId?.phone || 'Chưa có số điện thoại'}
                      </p>
                    </div>
                    {tenant.isRepresentative && (
                      <Tag color="blue" className="m-0">
                        Người đại diện
                      </Tag>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có thông tin thành viên." />
            )}
          </section>
        </div>
      )}
    </PortalPage>
  );
}
