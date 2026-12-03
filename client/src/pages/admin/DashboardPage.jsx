import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Card,
  Empty,
  Skeleton,
  Statistic,
  Table,
  Tag,
  message,
} from 'antd';
import {
  BarChartOutlined,
  DollarOutlined,
  HomeOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import axiosClient from '../../api/axiosClient';
import MaintenanceStatusTag from '../../components/tenant-dashboard/MaintenanceStatusTag';
import PortalPage from '../../components/tenant-dashboard/PortalPage';
import {
  formatDate,
  formatMoney,
  getApiErrorMessage,
} from '../../components/tenant-dashboard/portalUtils';

const getMonthLabel = (month) =>
  `${String(month).padStart(2, '0')}`;

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [revenue, setRevenue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      axiosClient.get('/dashboard/summary'),
      axiosClient.get('/dashboard/revenue-chart'),
    ])
      .then(([summaryResponse, chartResponse]) => {
        if (!active) return;
        setSummary(summaryResponse.data);
        setRevenue(chartResponse.data || []);
      })
      .catch((requestError) => {
        if (active) {
          const errorMessage = getApiErrorMessage(
            requestError,
            'Không thể tải dữ liệu dashboard.'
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
  }, []);

  const chartData = useMemo(
    () =>
      revenue.map((item) => ({
        ...item,
        label: getMonthLabel(item.month),
      })),
    [revenue]
  );

  const pendingColumns = [
    {
      title: 'Sự cố',
      dataIndex: 'title',
      key: 'title',
      render: (title, item) => (
        <div>
          <p className="mb-1 font-medium">{title}</p>
          <p className="m-0 text-xs text-slate-500">
            Phòng {item.roomId?.roomNumber || '—'}
          </p>
        </div>
      ),
    },
    {
      title: 'Người gửi',
      dataIndex: ['tenantId', 'fullName'],
      key: 'tenant',
      render: (name) => name || '—',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <MaintenanceStatusTag status={status} />,
    },
  ];

  const expiringColumns = [
    {
      title: 'Phòng',
      key: 'room',
      render: (_, contract) =>
        `Phòng ${contract.roomId?.roomNumber || '—'}`,
    },
    {
      title: 'Khách đại diện',
      key: 'tenant',
      render: (_, contract) => {
        const representative = contract.tenants?.find(
          (tenant) => tenant.status === 'ACTIVE' && tenant.isRepresentative
        );
        return representative?.userId?.fullName || '—';
      },
    },
    {
      title: 'Ngày hết hạn',
      dataIndex: 'endDate',
      key: 'endDate',
      render: formatDate,
    },
  ];

  const stats = [
    {
      title: 'Phòng đang thuê',
      value: summary?.occupiedRooms || 0,
      suffix: `/ ${summary?.totalRooms || 0}`,
      note: `Tỷ lệ lấp đầy ${summary?.occupancyRate || 0}%`,
      icon: <HomeOutlined />,
      color: '#2563eb',
    },
    {
      title: 'Khách đang lưu trú',
      value: summary?.activeTenantCount || 0,
      suffix: 'khách',
      note: 'Theo hợp đồng đang hiệu lực',
      icon: <TeamOutlined />,
      color: '#7c3aed',
    },
    {
      title: 'Doanh thu tháng này',
      value: formatMoney(summary?.currentMonthRevenue),
      note: 'Các hóa đơn đã thanh toán',
      icon: <DollarOutlined />,
      color: '#059669',
      isText: true,
    },
    {
      title: 'Tổng tiền chưa thu',
      value: formatMoney(summary?.unpaidTotal),
      note: 'Tất cả hóa đơn chưa thanh toán',
      icon: <BarChartOutlined />,
      color: '#ea580c',
      isText: true,
    },
  ];

  const chartTooltip = (value) => formatMoney(value);

  return (
    <PortalPage
      title="Dashboard tổng quan"
      description="Tình hình phòng, doanh thu và các việc cần ưu tiên xử lý."
      icon={<BarChartOutlined />}
    >
      {error && (
        <Alert className="mb-5" type="error" showIcon message={error} />
      )}
      {loading ? (
        <Skeleton active paragraph={{ rows: 12 }} />
      ) : (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <Card key={stat.title} className="rounded-xl border-slate-100">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-slate-500">{stat.title}</span>
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl"
                    style={{
                      color: stat.color,
                      backgroundColor: `${stat.color}15`,
                    }}
                  >
                    {stat.icon}
                  </span>
                </div>
                {stat.isText ? (
                  <p className="mb-1 text-xl font-bold text-slate-900">
                    {stat.value}
                  </p>
                ) : (
                  <Statistic
                    value={stat.value}
                    suffix={stat.suffix}
                    valueStyle={{ fontSize: 25, fontWeight: 700 }}
                  />
                )}
                <p className="mb-0 mt-2 text-xs text-slate-500">{stat.note}</p>
              </Card>
            ))}
          </section>

          <Card
            title="Doanh thu 6 tháng gần nhất"
            className="rounded-xl border-slate-100"
          >
            {chartData.length ? (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 12, right: 12, left: 12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickFormatter={(month, index) =>
                        `${month}/${chartData[index]?.year || ''}`
                      }
                    />
                    <YAxis
                      tickFormatter={(value) =>
                        value >= 1000000
                          ? `${(value / 1000000).toFixed(0)}tr`
                          : value
                      }
                    />
                    <Tooltip formatter={chartTooltip} />
                    <Legend />
                    <Bar
                      dataKey="paidRevenue"
                      name="Đã thu"
                      fill="#16a34a"
                      radius={[5, 5, 0, 0]}
                    />
                    <Bar
                      dataKey="unpaidRevenue"
                      name="Chưa thu"
                      fill="#f97316"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Empty description="Chưa có dữ liệu doanh thu." />
            )}
          </Card>

          <section className="grid gap-6 xl:grid-cols-2">
            <Card
              title={
                <span className="flex items-center gap-2">
                  Sự cố chờ xử lý
                  <Tag color="gold">
                    {summary?.pendingRequests?.length || 0}
                  </Tag>
                </span>
              }
              className="rounded-xl border-slate-100"
            >
              <Table
                rowKey="_id"
                columns={pendingColumns}
                dataSource={summary?.pendingRequests || []}
                pagination={false}
                size="small"
                locale={{ emptyText: 'Không có sự cố đang chờ.' }}
                scroll={{ x: 420 }}
              />
            </Card>
            <Card
              title={
                <span className="flex items-center gap-2">
                  Hợp đồng sắp hết hạn
                  <Tag color="orange">
                    {summary?.expiringContracts?.length || 0}
                  </Tag>
                </span>
              }
              className="rounded-xl border-slate-100"
            >
              <Table
                rowKey="_id"
                columns={expiringColumns}
                dataSource={summary?.expiringContracts || []}
                pagination={false}
                size="small"
                locale={{ emptyText: 'Không có hợp đồng sắp hết hạn.' }}
                scroll={{ x: 420 }}
              />
            </Card>
          </section>
        </div>
      )}
    </PortalPage>
  );
}
