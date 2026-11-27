import { PrismaClient, Role, UserStatus, Direction } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash('Admin@123456', 10);

  await prisma.user.upsert({
    where: { email: 'admin@domain.com' },
    update: {},
    create: {
      email: 'admin@domain.com',
      passwordHash: adminPassword,
      fullName: 'Super Admin',
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      allowedCountries: ['VN', 'CN'],
      validUntil: new Date('2030-12-31'),
      maxDevices: 5,
    },
  });

  await prisma.country.createMany({
    data: [
      { code: 'VN', nameVi: 'Việt Nam', nameEn: 'Vietnam', currency: 'VND', isActive: true },
      { code: 'CN', nameVi: 'Trung Quốc', nameEn: 'China', currency: 'CNY', isActive: true },
    ],
    skipDuplicates: true,
  });

  const sampleItems = [
    {
      countryCode: 'VN',
      hsCode: '09012110',
      descriptionVi: 'Cà phê đã rang, chưa khử caffein, chưa xay',
      descriptionEn: 'Roasted coffee, not decaffeinated, not ground',
      unit: 'kg',
      exportRate: 0,
      mfnRate: 30,
      ftaRates: { ACFTA_Form_E: 0, RCEP: 5 },
      vatRate: 8,
      policyNote: 'Kiểm dịch thực vật khi xuất khẩu theo quy định.',
      legalBasis: 'Nghị định biểu thuế XNK hiện hành',
    },
    {
      countryCode: 'VN',
      hsCode: '08106000',
      descriptionVi: 'Sầu riêng tươi',
      descriptionEn: 'Fresh durians',
      unit: 'kg',
      exportRate: 0,
      mfnRate: 20,
      ftaRates: { ACFTA_Form_E: 0, RCEP: 0 },
      vatRate: 5,
      policyNote: 'Yêu cầu mã số vùng trồng và cơ sở đóng gói xuất khẩu.',
      legalBasis: 'Nghị định biểu thuế XNK hiện hành',
    },
  ];

  for (const item of sampleItems) {
    const existing = await prisma.hsCode.findFirst({
      where: { countryCode: item.countryCode, hsCode: item.hsCode },
    });

    if (!existing) {
      const createdHs = await prisma.hsCode.create({
        data: {
          countryCode: item.countryCode,
          hsCode: item.hsCode,
          descriptionVi: item.descriptionVi,
          descriptionEn: item.descriptionEn,
          unit: item.unit,
        },
      });

      await prisma.taxRate.createMany({
        data: [
          {
            hsCodeId: createdHs.id,
            direction: Direction.EXPORT,
            exportRate: item.exportRate,
            policyNote: item.policyNote,
            legalBasis: item.legalBasis,
            effectiveAt: new Date('2026-01-01'),
          },
          {
            hsCodeId: createdHs.id,
            direction: Direction.IMPORT,
            mfnRate: item.mfnRate,
            ftaRates: item.ftaRates,
            vatRate: item.vatRate,
            policyNote: item.policyNote,
            legalBasis: item.legalBasis,
            effectiveAt: new Date('2026-01-01'),
          },
        ],
      });
    }
  }

  console.log('Seed dữ liệu mẫu hoàn tất!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });