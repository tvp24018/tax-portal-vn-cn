import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Direction, Role, UserStatus } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const countryCode = (searchParams.get('country') || 'VN').toUpperCase();
    const rawDirection = (searchParams.get('direction') || 'IMPORT').toUpperCase();
    const direction: Direction =
      rawDirection === 'EXPORT' ? Direction.EXPORT : Direction.IMPORT;
    const q = (searchParams.get('q') || '').trim();

    const currentUser = await getCurrentUser();

    // Trường hợp 1: Đã đăng nhập — kiểm tra trạng thái, ngày hết hạn và thị trường được cấp quyền
    if (currentUser) {
      if (currentUser.status !== UserStatus.ACTIVE) {
        return NextResponse.json(
          { error: `Tài khoản đang ở trạng thái ${currentUser.status}. Không thể tra cứu.` },
          { status: 403 }
        );
      }

      if (currentUser.validUntil && new Date(currentUser.validUntil) < new Date()) {
        return NextResponse.json(
          { error: 'Tài khoản đã hết hạn sử dụng. Vui lòng liên hệ gia hạn.' },
          { status: 403 }
        );
      }

      const isSuperAdmin = currentUser.role === Role.SUPER_ADMIN;
      const allowedList =
        currentUser.allowedCountries && currentUser.allowedCountries.length > 0
          ? currentUser.allowedCountries.map((c) => c.toUpperCase())
          : ['VN', 'CN'];

      if (!isSuperAdmin && !allowedList.includes(countryCode)) {
        return NextResponse.json(
          {
            error: `Tài khoản của bạn chưa được cấp quyền tra cứu thị trường ${countryCode}.`,
          },
          { status: 403 }
        );
      }

      const items = await prisma.hsCode.findMany({
        where: {
          countryCode,
          ...(q
            ? {
                OR: [
                  { hsCode: { contains: q, mode: 'insensitive' } },
                  { descriptionVi: { contains: q, mode: 'insensitive' } },
                  { descriptionEn: { contains: q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        include: {
          country: true,
          taxRates: {
            where: { direction },
            orderBy: { effectiveAt: 'desc' },
          },
        },
        take: 25,
        orderBy: { hsCode: 'asc' },
      });

      return NextResponse.json({
        data: items,
        meta: { countryCode, direction, query: q, count: items.length },
      });
    }

    // Trường hợp 2: Khách chưa đăng nhập — cho phép tra cứu VN và CN theo ngày hiệu lực/hạn tài khoản
    const allowedCountries = ['VN', 'CN'];
    if (!allowedCountries.includes(countryCode)) {
      return NextResponse.json(
        { error: 'Thị trường chưa được hỗ trợ. Hiện chỉ hỗ trợ VN và CN.' },
        { status: 400 }
      );
    }

    const items = await prisma.hsCode.findMany({
      where: {
        countryCode,
        ...(q
          ? {
              OR: [
                { hsCode: { contains: q, mode: 'insensitive' } },
                { descriptionVi: { contains: q, mode: 'insensitive' } },
                { descriptionEn: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        country: true,
        taxRates: {
          where: { direction },
          orderBy: { effectiveAt: 'desc' },
        },
      },
      take: 25,
      orderBy: { hsCode: 'asc' },
    });

    return NextResponse.json({
      data: items,
      meta: { countryCode, direction, query: q, count: items.length },
    });
  } catch (err) {
    console.error('Lookup error:', err);
    return NextResponse.json(
      { error: 'Có lỗi xảy ra khi truy vấn dữ liệu biểu thuế.' },
      { status: 500 }
    );
  }
}