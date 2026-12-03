require('../models/User');

const Contract = require('../models/Contract');
const Invoice = require('../models/Invoice');

const findActiveContract = (userId) =>
  Contract.findOne({
    status: 'ACTIVE',
    tenants: {
      $elemMatch: {
        userId,
        status: 'ACTIVE',
      },
    },
  });

const getMyRoom = async (req, res, next) => {
  try {
    const activeContract = await findActiveContract(req.user.userId)
      .populate('roomId')
      .populate('tenants.userId', 'fullName phone');

    if (!activeContract) {
      return res.status(200).json({
        success: true,
        message: 'Bạn hiện chưa có hợp đồng thuê phòng nào đang hiệu lực.',
        data: null,
      });
    }

    const contract = activeContract.toObject();
    contract.tenants = contract.tenants.filter(
      (tenant) => tenant.status === 'ACTIVE'
    );

    return res.status(200).json({
      success: true,
      message: 'Lấy thông tin phòng thành công.',
      data: contract,
    });
  } catch (error) {
    return next(error);
  }
};

const buildVietQrUrl = (invoice) => {
  const { VIETQR_BANK_ID, VIETQR_ACCOUNT_NO, VIETQR_ACCOUNT_NAME } =
    process.env;

  if (!VIETQR_BANK_ID || !VIETQR_ACCOUNT_NO || !VIETQR_ACCOUNT_NAME) {
    return null;
  }

  const params = new URLSearchParams({
    amount: String(invoice.totalAmount),
    addInfo: invoice.invoiceCode,
    accountName: VIETQR_ACCOUNT_NAME,
  });

  return `https://img.vietqr.io/image/${encodeURIComponent(
    VIETQR_BANK_ID
  )}-${encodeURIComponent(VIETQR_ACCOUNT_NO)}-compact2.png?${params}`;
};

const getMyInvoices = async (req, res, next) => {
  try {
    const activeContract = await findActiveContract(req.user.userId);

    if (!activeContract) {
      return res.status(200).json({
        success: true,
        message: 'Bạn hiện chưa có hợp đồng thuê phòng nào đang hiệu lực.',
        data: [],
      });
    }

    const invoices = await Invoice.find({
      contractId: activeContract._id,
    }).sort({ year: -1, month: -1 });

    const data = invoices.map((invoice) => {
      const result = invoice.toObject();
      result.vietqrUrl =
        result.status === 'UNPAID' ? buildVietQrUrl(result) : null;
      return result;
    });

    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách hóa đơn thành công.',
      data,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  findActiveContract,
  getMyRoom,
  getMyInvoices,
};
