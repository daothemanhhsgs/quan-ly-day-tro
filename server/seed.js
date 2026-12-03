require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Contract = require('./models/Contract');
const Invoice = require('./models/Invoice');
const MaintenanceRequest = require('./models/MaintenanceRequest');
const Room = require('./models/Room');
const User = require('./models/User');
const UtilityReading = require('./models/UtilityReading');

const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const makeMonthList = () => {
  const now = new Date();
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      firstMonth.getFullYear(),
      firstMonth.getMonth() + index,
      1
    );
    return { year: date.getFullYear(), month: date.getMonth() + 1 };
  });
};

const seedDatabase = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('Thiếu biến môi trường MONGODB_URI trong server/.env.');
    }

    await mongoose.connect(process.env.MONGODB_URI);
    await Promise.all([
      User.deleteMany({}),
      Room.deleteMany({}),
      Contract.deleteMany({}),
      UtilityReading.deleteMany({}),
      Invoice.deleteMany({}),
      MaintenanceRequest.deleteMany({}),
    ]);

    const password = await bcrypt.hash('123456', 10);
    const userSpecs = [
      {
        fullName: 'Quản trị viên',
        email: 'admin@daytro.local',
        phone: '0900000000',
        cccd: '000000000001',
        role: 'ADMIN',
      },
      {
        fullName: 'Nguyễn Minh Anh',
        email: 'tenant1@daytro.local',
        phone: '0900000001',
        cccd: '000000000002',
        role: 'TENANT',
      },
      {
        fullName: 'Trần Quốc Bảo',
        email: 'tenant2@daytro.local',
        phone: '0900000002',
        cccd: '000000000003',
        role: 'TENANT',
      },
      {
        fullName: 'Lê Thu Hà',
        email: 'tenant3@daytro.local',
        phone: '0900000003',
        cccd: '000000000004',
        role: 'TENANT',
      },
      {
        fullName: 'Phạm Gia Huy',
        email: 'tenant4@daytro.local',
        phone: '0900000004',
        cccd: '000000000005',
        role: 'TENANT',
      },
      {
        fullName: 'Võ Ngọc Lan',
        email: 'tenant5@daytro.local',
        phone: '0900000005',
        cccd: '000000000006',
        role: 'TENANT',
      },
      {
        fullName: 'Đặng Tuấn Kiệt',
        email: 'tenant6@daytro.local',
        phone: '0900000006',
        cccd: '000000000007',
        role: 'TENANT',
      },
      {
        fullName: 'Bùi Khánh Linh',
        email: 'tenant7@daytro.local',
        phone: '0900000007',
        cccd: '000000000008',
        role: 'TENANT',
      },
      {
        fullName: 'Hoàng Đức Nam',
        email: 'tenant8@daytro.local',
        phone: '0900000008',
        cccd: '000000000009',
        role: 'TENANT',
      },
    ];
    const users = await User.insertMany(
      userSpecs.map((user) => ({ ...user, password }))
    );
    const admin = users[0];
    const tenants = users.slice(1);

    const roomSpecs = Array.from({ length: 10 }, (_, index) => {
      const roomNumber = String(101 + index);
      let status = 'AVAILABLE';
      if (index < 4) status = 'OCCUPIED';
      if (index === 9) status = 'MAINTENANCE';

      return {
        roomNumber,
        floor: Math.floor(index / 4) + 1,
        area: 20 + (index % 3) * 2,
        monthlyRent: 3000000 + (index % 4) * 250000,
        maxOccupants: index === 0 ? 3 : 2,
        status,
        description: `Phòng ${roomNumber} sáng, thoáng và có cửa sổ.`,
        amenities: ['Wi-Fi', 'Máy lạnh', 'Nhà vệ sinh riêng'],
        images: [],
      };
    });
    const rooms = await Room.insertMany(roomSpecs);
    const roomByNumber = new Map(
      rooms.map((room) => [room.roomNumber, room])
    );

    const contractSpecs = [
      {
        roomNumber: '101',
        tenantIndexes: [0, 1, 2],
        representativeIndex: 0,
        endDate: addDays(new Date(), 90),
      },
      {
        roomNumber: '102',
        tenantIndexes: [3, 4],
        representativeIndex: 3,
        endDate: addDays(new Date(), 120),
      },
      {
        roomNumber: '103',
        tenantIndexes: [5],
        representativeIndex: 5,
        endDate: addDays(new Date(), 75),
      },
      {
        roomNumber: '104',
        tenantIndexes: [6, 7],
        representativeIndex: 6,
        endDate: addDays(new Date(), 15),
      },
    ];
    const contractStartDate = new Date(
      new Date().getFullYear(),
      new Date().getMonth() - 6,
      1
    );
    const contracts = await Contract.insertMany(
      contractSpecs.map((spec) => ({
        roomId: roomByNumber.get(spec.roomNumber)._id,
        tenants: spec.tenantIndexes.map((tenantIndex) => {
          const isFormerTenant = spec.roomNumber === '101' && tenantIndex === 2;
          return {
            userId: tenants[tenantIndex]._id,
            isRepresentative: tenantIndex === spec.representativeIndex,
            status: isFormerTenant ? 'LEFT' : 'ACTIVE',
            joinedAt: contractStartDate,
            leftAt: isFormerTenant ? addDays(new Date(), -30) : null,
          };
        }),
        startDate: contractStartDate,
        endDate: spec.endDate,
        deposit: roomByNumber.get(spec.roomNumber).monthlyRent,
        monthlyRent: roomByNumber.get(spec.roomNumber).monthlyRent,
        electricPrice: 3500,
        waterPrice: 25000,
        serviceFees: {
          wifi: 100000,
          trash: 30000,
          parking: 0,
          other: 0,
        },
        status: 'ACTIVE',
      }))
    );

    const months = makeMonthList();
    const readingsToCreate = [];
    contracts.forEach((contract, contractIndex) => {
      months.forEach(({ year, month }, monthIndex) => {
        const oldElectric = 1000 + contractIndex * 140 + monthIndex * 120;
        const oldWater = 50 + contractIndex * 12 + monthIndex * 5;
        readingsToCreate.push({
          roomId: contract.roomId,
          month,
          year,
          oldElectric,
          newElectric: oldElectric + 100 + contractIndex * 20 + monthIndex * 5,
          oldWater,
          newWater: oldWater + 4 + contractIndex + monthIndex,
          recordedBy: admin._id,
        });
      });
    });
    const readings = await UtilityReading.insertMany(readingsToCreate);
    const readingByRoomAndMonth = new Map(
      readings.map((reading) => [
        `${reading.roomId}-${reading.year}-${reading.month}`,
        reading,
      ])
    );

    const invoicesToCreate = [];
    contracts.forEach((contract, contractIndex) => {
      const room = rooms.find((item) => item._id.equals(contract.roomId));
      months.forEach(({ year, month }, monthIndex) => {
        const reading = readingByRoomAndMonth.get(
          `${contract.roomId}-${year}-${month}`
        );
        const electricUsed = reading.newElectric - reading.oldElectric;
        const waterUsed = reading.newWater - reading.oldWater;
        const electricAmount = electricUsed * contract.electricPrice;
        const waterAmount = waterUsed * contract.waterPrice;
        const serviceFees = { wifi: 100000, trash: 30000, parking: 0, other: 0 };
        const totalServiceFee = Object.values(serviceFees).reduce(
          (total, fee) => total + fee,
          0
        );
        const totalAmount =
          contract.monthlyRent +
          electricAmount +
          waterAmount +
          totalServiceFee;
        const status =
          monthIndex === months.length - 1 ||
          (monthIndex + contractIndex) % 4 === 0
            ? 'UNPAID'
            : 'PAID';

        invoicesToCreate.push({
          invoiceCode: `INV-${year}${String(month).padStart(2, '0')}-${room.roomNumber}`,
          roomId: room._id,
          contractId: contract._id,
          utilityReadingId: reading._id,
          month,
          year,
          details: {
            roomRent: contract.monthlyRent,
            oldElectric: reading.oldElectric,
            newElectric: reading.newElectric,
            electricUsed,
            electricPrice: contract.electricPrice,
            electricAmount,
            oldWater: reading.oldWater,
            newWater: reading.newWater,
            waterUsed,
            waterPrice: contract.waterPrice,
            waterAmount,
            serviceFees,
            totalServiceFee,
          },
          totalAmount,
          status,
          dueDate: new Date(year, month - 1, 10),
          paidAt: status === 'PAID' ? new Date(year, month - 1, 15) : null,
          paymentMethod: status === 'PAID' ? 'BANK_TRANSFER' : null,
        });
      });
    });
    await Invoice.insertMany(invoicesToCreate);

    const maintenanceSpecs = [
      {
        roomNumber: '101',
        tenantIndex: 0,
        title: 'Vòi nước bị rò rỉ',
        description: 'Vòi nước trong nhà vệ sinh bị rò khi khóa.',
        status: 'PENDING',
        adminNote: '',
      },
      {
        roomNumber: '102',
        tenantIndex: 3,
        title: 'Máy lạnh làm mát yếu',
        description: 'Máy lạnh hoạt động nhưng phòng chưa đủ mát.',
        status: 'IN_PROGRESS',
        adminNote: 'Đã lên lịch kiểm tra thiết bị.',
      },
      {
        roomNumber: '103',
        tenantIndex: 5,
        title: 'Đèn hành lang chập chờn',
        description: 'Đèn gần cửa phòng nhấp nháy vào buổi tối.',
        status: 'RESOLVED',
        adminNote: 'Đã thay bóng đèn mới.',
      },
      {
        roomNumber: '104',
        tenantIndex: 6,
        title: 'Khóa cửa khó sử dụng',
        description: 'Ổ khóa cửa chính bị kẹt khi xoay chìa.',
        status: 'PENDING',
        adminNote: '',
      },
    ];
    await MaintenanceRequest.insertMany(
      maintenanceSpecs.map((request) => ({
        roomId: roomByNumber.get(request.roomNumber)._id,
        tenantId: tenants[request.tenantIndex]._id,
        title: request.title,
        description: request.description,
        status: request.status,
        adminNote: request.adminNote,
        resolvedAt: request.status === 'RESOLVED' ? new Date() : null,
        images: [],
      }))
    );

    console.log('Đã tạo dữ liệu mẫu thành công.');
    console.log('Tài khoản admin: admin@daytro.local / 123456');
    console.log('Tài khoản tenant: tenant1@daytro.local đến tenant8@daytro.local / 123456');
    console.log('Dữ liệu gồm 10 phòng, hợp đồng, hóa đơn 6 tháng và 4 yêu cầu sửa chữa.');
  } catch (error) {
    console.error('Tạo dữ liệu mẫu thất bại:', error);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
    } catch (error) {
      console.error('Ngắt kết nối MongoDB thất bại:', error);
      process.exitCode = 1;
    }
  }
};

seedDatabase();
