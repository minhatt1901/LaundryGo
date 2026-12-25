import { PrismaClient, Role, Shift } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function getDateOffsetStr(daysOffset: number): string {
  const now = new Date();
  // Shift to UTC+7
  const utc7 = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  utc7.setUTCDate(utc7.getUTCDate() + daysOffset);
  return utc7.toISOString().slice(0, 10);
}

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Seed 3 core demo accounts
  const customer = await prisma.user.upsert({
    where: { email: 'customer@laundrygo.demo' },
    update: {},
    create: {
      email: 'customer@laundrygo.demo',
      passwordHash,
      fullName: 'Nguyễn Minh An (Khách)',
      phone: '0901000001',
      role: Role.CUSTOMER,
      defaultAddress: '123 Lý Thường Kiệt, Quận 10, TP.HCM',
      lat: 10.772,
      lng: 106.658,
    },
  });

  const owner = await prisma.user.upsert({
    where: { email: 'owner@laundrygo.demo' },
    update: {},
    create: {
      email: 'owner@laundrygo.demo',
      passwordHash,
      fullName: 'Trần Thị Ba (Chủ tiệm)',
      phone: '0901000002',
      role: Role.SHOP_OWNER,
    },
  });

  await prisma.user.upsert({
    where: { email: 'shipper@laundrygo.demo' },
    update: {},
    create: {
      email: 'shipper@laundrygo.demo',
      passwordHash,
      fullName: 'Lê Hoàng Shipper',
      phone: '0901000003',
      role: Role.SHIPPER,
    },
  });

  // Additional owners for nearby shops
  const extraOwners = await Promise.all(
    [1, 2, 3, 4, 5].map((idx) =>
      prisma.user.upsert({
        where: { email: `owner${idx}@laundrygo.demo` },
        update: {},
        create: {
          email: `owner${idx}@laundrygo.demo`,
          passwordHash,
          fullName: `Chủ tiệm khu vực ${idx}`,
          phone: `090200000${idx}`,
          role: Role.SHOP_OWNER,
        },
      })
    )
  );

  // 2. Seed 6 laundry shops around KTX Lý Thường Kiệt (10.772, 106.658)
  const shopConfigs = [
    {
      ownerId: extraOwners[0].id,
      name: 'Tiệm Giặt Gần KTX (Giờ cao điểm)',
      address: '145 Lý Thường Kiệt, Quận 10, TP.HCM',
      lat: 10.774,
      lng: 106.659,
      phone: '0909000101',
      description: 'Ngay sát cổng KTX, thường đầy sớm vào giờ cao điểm.',
      turnaroundHours: 4,
      ratingAvg: 4.7,
      ratingCount: 38,
      isPeakFullToday: true,
      basePrice: 11000,
    },
    {
      ownerId: owner.id,
      name: 'Tiệm Giặt Sạch Cô Ba',
      address: '456 Tô Hiến Thành, Quận 10, TP.HCM',
      lat: 10.777,
      lng: 106.664,
      phone: '0909000102',
      description: 'Giặt sấy thơm lâu, phân loại đồ trắng riêng.',
      turnaroundHours: 4,
      ratingAvg: 4.9,
      ratingCount: 52,
      isPeakFullToday: false,
      basePrice: 12000,
    },
    {
      ownerId: extraOwners[1].id,
      name: 'Laundry Express 3 Tháng 2',
      address: '789 Ba Tháng Hai, Quận 10, TP.HCM',
      lat: 10.768,
      lng: 106.667,
      phone: '0909000103',
      description: 'Nhận giặt lấy nhanh trong 3 giờ cho dân văn phòng.',
      turnaroundHours: 3,
      ratingAvg: 4.8,
      ratingCount: 29,
      isPeakFullToday: false,
      basePrice: 14000,
    },
    {
      ownerId: extraOwners[2].id,
      name: 'Giặt Ủi Sinh Viên Sư Vạn Hạnh',
      address: '210 Sư Vạn Hạnh, Quận 10, TP.HCM',
      lat: 10.77,
      lng: 106.67,
      phone: '0909000104',
      description: 'Giá mềm cho sinh viên, sấy khô 100% ngày mưa.',
      turnaroundHours: 5,
      ratingAvg: 4.6,
      ratingCount: 41,
      isPeakFullToday: false,
      basePrice: 10000,
    },
    {
      ownerId: extraOwners[3].id,
      name: 'Tiệm Giặt Thơm Tân Bình',
      address: '88 Hoàng Hoa Thám, Tân Bình, TP.HCM',
      lat: 10.799,
      lng: 106.647,
      phone: '0909000105',
      description: 'Chuyên giặt chăn mền, rèm cửa và quần áo công sở.',
      turnaroundHours: 6,
      ratingAvg: 4.7,
      ratingCount: 19,
      isPeakFullToday: false,
      basePrice: 13000,
    },
    {
      ownerId: extraOwners[4].id,
      name: 'Bọt Trắng Laundry CMT8',
      address: '215 Cách Mạng Tháng 8, Quận 3, TP.HCM',
      lat: 10.776,
      lng: 106.681,
      phone: '0909000106',
      description: 'Máy giặt công nghiệp mới, nước xả hữu cơ an toàn.',
      turnaroundHours: 4,
      ratingAvg: 4.8,
      ratingCount: 33,
      isPeakFullToday: false,
      basePrice: 15000,
    },
  ];

  const today = getDateOffsetStr(0);
  const tomorrow = getDateOffsetStr(1);
  const shifts: Shift[] = [Shift.MORNING, Shift.AFTERNOON, Shift.EVENING];

  for (const cfg of shopConfigs) {
    const shop = await prisma.laundryShop.upsert({
      where: { ownerId: cfg.ownerId },
      update: {
        name: cfg.name,
        address: cfg.address,
        lat: cfg.lat,
        lng: cfg.lng,
      },
      create: {
        ownerId: cfg.ownerId,
        name: cfg.name,
        address: cfg.address,
        lat: cfg.lat,
        lng: cfg.lng,
        phone: cfg.phone,
        description: cfg.description,
        isOpen: true,
        turnaroundHours: cfg.turnaroundHours,
        ratingAvg: cfg.ratingAvg,
        ratingCount: cfg.ratingCount,
      },
    });

    const existingServices = await prisma.shopService.count({
      where: { shopId: shop.id },
    });
    if (existingServices === 0) {
      await prisma.shopService.createMany({
        data: [
          {
            shopId: shop.id,
            name: 'Giặt sấy thường',
            unit: 'KG',
            price: cfg.basePrice,
            minQuantity: 2.0,
          },
          {
            shopId: shop.id,
            name: 'Giặt hấp / Ủi phẳng',
            unit: 'KG',
            price: cfg.basePrice + 10000,
            minQuantity: 2.0,
          },
          {
            shopId: shop.id,
            name: 'Giặt chăn mền',
            unit: 'ITEM',
            price: 45000,
            minQuantity: 1.0,
          },
        ],
      });
    }

    for (const date of [today, tomorrow]) {
      for (const shift of shifts) {
        const isPeakFull = cfg.isPeakFullToday && date === today;
        await prisma.timeSlot.upsert({
          where: {
            shopId_date_shift: {
              shopId: shop.id,
              date,
              shift,
            },
          },
          update: {},
          create: {
            shopId: shop.id,
            date,
            shift,
            maxSlots: isPeakFull ? 6 : 8,
            bookedSlots: isPeakFull ? 6 : shift === Shift.AFTERNOON ? 4 : 2,
          },
        });
      }
    }
  }

  console.log(
    `Seeded LaundryGo demo data (customer: ${customer.email}, shops: ${shopConfigs.length})`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
