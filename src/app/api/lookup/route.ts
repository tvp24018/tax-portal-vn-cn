import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}


export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const rawCountry = (searchParams.get('country') || 'VN').trim().toUpperCase();
    const country = rawCountry === 'CN' ? 'CN' : 'VN';

    const rawDirection = (searchParams.get('direction') || 'IMPORT').trim().toUpperCase();
    const direction = rawDirection === 'EXPORT' ? 'EXPORT' : 'IMPORT';

    const q = (searchParams.get('q') || '').trim();

    if (!q) {
      return NextResponse.json(
        { error: 'Vui lòng nhập mã HS hoặc tên sản phẩm cần tra cứu.' },
        { status: 400 }
      );
    }

    const normalizedCode = q.replace(/[\s.]/g, '');
    const digitsOnly = q.replace(/\D+/g, '');
    const isPureCodeQuery = /^\d+$/.test(normalizedCode) && digitsOnly.length >= 2;

    const whereClause = isPureCodeQuery
      ? {
          countryCode: country,
          hsCode: {
            startsWith: digitsOnly,
          },
        }
      : {
          countryCode: country,
          OR: [
            {
              hsCode: {
                contains: normalizedCode || q,
                mode: 'insensitive' as const,
              },
            },
            {
              descriptionVi: {
                contains: q,
                mode: 'insensitive' as const,
              },
            },
            {
              descriptionEn: {
                contains: q,
                mode: 'insensitive' as const,
              },
            },
          ],
        };

    // Khi gõ 4 số hoặc 6 số, lấy nhiều bản ghi hơn để có đủ dữ liệu phân nhóm / danh sách mã 8 số con
    const takeLimit =
      digitsOnly.length === 4 ? 60 : digitsOnly.length === 6 ? 60 : 30;

    const rows = await prisma.hsCode.findMany({
      where: whereClause,
      include: {
        country: true,
        taxRates: {
          where: {
            direction,
          },
        },
      },
      orderBy: {
        hsCode: 'asc',
      },
      take: takeLimit,
    });

    // Nếu lọc theo direction không trả về taxRates nào (do dữ liệu chỉ gắn một chiều), fallback lấy tất cả taxRates của mã
    const data = await Promise.all(
      rows.map(async (item) => {
        if (item.taxRates && item.taxRates.length > 0) {
          return item;
        }
        const allRates = await prisma.taxRate.findMany({
          where: { hsCodeId: item.id },
        });
        return {
          ...item,
          taxRates: allRates,
        };
      })
    );

    return NextResponse.json({
      data,
      meta: {
        country,
        direction,
        query: q,
        digitsLength: digitsOnly.length,
        total: data.length,
      },
    });
  } catch (error) {
    console.error('Lỗi tại GET /api/lookup:', error);
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi khi truy vấn dữ liệu biểu thuế.' },
      { status: 500 }
    );
  }
}