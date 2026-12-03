const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const apiOrigin = apiUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');

export const formatMoney = (value) =>
  `${Number(value || 0).toLocaleString('vi-VN')} đ`;

export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('vi-VN');
};

export const getImageUrl = (value) => {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `${apiOrigin}/${String(value).replace(/^\/+/, '')}`;
};

export const getApiErrorMessage = (error, fallback) =>
  error?.message || error?.response?.data?.message || fallback;

export const getInvoiceDetails = (details = {}) => {
  const serviceFees = details.serviceFees || {};
  const rows = [
    { label: 'Tiền thuê phòng', amount: details.roomRent },
    {
      label: `Tiền điện (${details.electricUsed || 0} kWh × ${formatMoney(details.electricPrice)})`,
      amount: details.electricAmount,
    },
    {
      label: `Tiền nước (${details.waterUsed || 0} m³ × ${formatMoney(details.waterPrice)})`,
      amount: details.waterAmount,
    },
    { label: 'Wi-Fi', amount: serviceFees.wifi },
    { label: 'Vệ sinh / rác', amount: serviceFees.trash },
    { label: 'Gửi xe', amount: serviceFees.parking },
    { label: 'Phí khác', amount: serviceFees.other },
  ];

  return rows.filter((row) => row.amount !== undefined && row.amount !== null);
};
