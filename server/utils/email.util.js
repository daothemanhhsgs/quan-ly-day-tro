const nodemailer = require('nodemailer');

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const quantity = new Intl.NumberFormat('vi-VN');
const emailPattern = /^[^\s,;<>@"\x00-\x1F\x7F]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const qrImageLimit = 512 * 1024;
const qrImageContentId = 'vietqr@quan-ly-day-tro';
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

function emailError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function getVietQrUrl(value) {
  if (typeof value !== 'string') {
    return null;
  }

  try {
    const url = new URL(value);
    if (
      url.origin === 'https://img.vietqr.io'
      && !url.username
      && !url.password
      && /^\/image\/[a-z0-9-]+-compact2\.(?:svg|png)$/i.test(url.pathname)
    ) {
      return url;
    }
  } catch {
    // An invalid optional URL should not prevent sending the reminder.
  }

  return null;
}

async function loadQrImage(url) {
  if (!url) {
    return null;
  }

  const pngUrl = new URL(url.href);
  pngUrl.pathname = pngUrl.pathname.replace(/\.svg$/i, '.png');

  try {
    const response = await fetch(pngUrl, {
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    });
    const contentType = response.headers.get('content-type')?.split(';')[0];
    if (!response.ok || contentType !== 'image/png' || !response.body) {
      await response.body?.cancel();
      return null;
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > qrImageLimit) {
        return null;
      }
      chunks.push(chunk);
    }

    const image = Buffer.concat(chunks, size);
    return image.subarray(0, pngSignature.length).equals(pngSignature) ? image : null;
  } catch {
    // The payment link remains available when the inline image cannot be loaded.
    return null;
  }
}

function usageDescription(start, end, used, price, unit) {
  return [
    `${quantity.format(start ?? 0)} → ${quantity.format(end ?? 0)}`,
    `${quantity.format(used ?? 0)} ${unit} × ${money.format(price ?? 0)}`,
  ].join(' · ');
}

function invoiceRows(details) {
  const serviceFees = details.serviceFees ?? {};
  return [
    ['Tiền phòng', '', details.roomRent],
    [
      'Tiền điện',
      usageDescription(details.oldElectric, details.newElectric, details.electricUsed, details.electricPrice, 'kWh'),
      details.electricAmount,
    ],
    [
      'Tiền nước',
      usageDescription(details.oldWater, details.newWater, details.waterUsed, details.waterPrice, 'm³'),
      details.waterAmount,
    ],
    ['Wi-Fi', '', serviceFees.wifi],
    ['Rác', '', serviceFees.trash],
    ['Gửi xe', '', serviceFees.parking],
    ['Dịch vụ khác', '', serviceFees.other],
    ['Tổng phí dịch vụ', '', details.totalServiceFee],
  ];
}

function buildMessage({ recipientName, invoice, roomNumber, qrUrl, qrImage }) {
  const invoiceCode = String(invoice.invoiceCode).replace(/[\r\n]+/g, ' ');
  const period = `${String(invoice.month).padStart(2, "0")}/${invoice.year}`;
  const greeting = `Chào ${recipientName || "bạn"},`;
  const summary = `Hóa đơn ${invoiceCode} của phòng ${roomNumber || "thuê"} kỳ ${period} đang chờ thanh toán.`;
  const total = money.format(invoice.totalAmount);
  const rows = invoiceRows(invoice.details ?? {});

  const textRows = rows.map(([label, item, amount]) => (
    `${label}${item ? ` (${item})` : ""}: ${money.format(amount ?? 0)}`
  ));
  const text = [
    greeting,
    summary,
    '',
    ...textRows,
    `Tổng thanh toán: ${total}`,
    ...(qrUrl ? ['', `Mở mã VietQR để thanh toán: ${qrUrl.href}`] : []),
  ].join('\n');

  const htmlRows = rows.map(([label, item, amount]) => (
    `<tr>
      <th scope="row" style="padding:8px;text-align:left;font-weight:normal;border-bottom:1px solid #ddd">
        ${escapeHtml(label)}${item ? `<br><small>${escapeHtml(item)}</small>` : ""}
      </th>
      <td style="padding:8px;text-align:right;white-space:nowrap;border-bottom:1px solid #ddd">${escapeHtml(money.format(amount ?? 0))}</td>
    </tr>`
  )).join('');

  const html = `
    <div lang="vi" style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#172033">
      <h1 style="font-size:21px">Nhắc thanh toán tiền phòng</h1>
      <p>${escapeHtml(greeting)}</p>
      <p>${escapeHtml(summary)}</p>
      <table style="width:100%;border-collapse:collapse">
        <thead><tr><th scope="col" style="text-align:left;padding:8px">Khoản thu</th><th scope="col" style="text-align:right;padding:8px">Số tiền</th></tr></thead>
        <tbody>${htmlRows}</tbody>
      </table>
      <p><strong>Tổng thanh toán ${escapeHtml(total)}</strong></p>
      ${qrImage ? `<p><img src="cid:${qrImageContentId}" alt="Mã VietQR thanh toán" width="280" style="max-width:100%;height:auto"></p>` : ""}
      ${qrUrl ? `<p><a href="${escapeHtml(qrUrl.href)}">Mở mã VietQR để thanh toán</a></p>` : ""}
    </div>`;

  return { subject: `Nhắc thanh toán hóa đơn ${invoiceCode}`, text, html };
}

async function sendInvoiceEmail({ to, recipientName, invoice, roomNumber, vietqrUrl }) {
  const recipient = typeof to === 'string' ? to.trim() : '';
  if (!emailPattern.test(recipient)) {
    throw emailError(400, 'Người đại diện chưa có địa chỉ email hợp lệ.');
  }

  const sender = process.env.EMAIL_USER?.trim();
  const password = process.env.EMAIL_PASS?.replace(/\s/g, '');
  if (!sender || !emailPattern.test(sender) || !password) {
    throw emailError(503, 'Chức năng gửi email chưa được cấu hình.');
  }

  const qrUrl = getVietQrUrl(vietqrUrl);
  const qrImage = await loadQrImage(qrUrl);
  const message = buildMessage({ recipientName, invoice, roomNumber, qrUrl, qrImage });

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: sender, pass: password },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    await transporter.sendMail({
      from: { name: 'Quản lý dãy trọ', address: sender },
      to: { address: recipient },
      ...message,
      attachments: qrImage ? [{
        filename: 'vietqr.png',
        content: qrImage,
        contentType: 'image/png',
        cid: qrImageContentId,
      }] : [],
    });
  } catch {
    throw emailError(503, 'Không thể gửi email lúc này. Vui lòng thử lại sau.');
  }
}

module.exports = { sendInvoiceEmail };
