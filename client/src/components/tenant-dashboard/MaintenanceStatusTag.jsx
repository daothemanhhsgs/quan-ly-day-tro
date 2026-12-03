import { Tag } from 'antd';

const statusInfo = {
  PENDING: { label: 'Chờ xử lý', color: 'gold' },
  IN_PROGRESS: { label: 'Đang xử lý', color: 'blue' },
  DONE: { label: 'Đã hoàn tất', color: 'green' },
  RESOLVED: { label: 'Đã hoàn tất', color: 'green' },
};

export default function MaintenanceStatusTag({ status }) {
  const info = statusInfo[status] || { label: status || 'Không rõ', color: 'default' };
  return <Tag color={info.color}>{info.label}</Tag>;
}
