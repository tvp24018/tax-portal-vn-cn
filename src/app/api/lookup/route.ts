import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Direction, Role, UserStatus } from '@prisma/client';

const FREE_GUEST_QUOTA = 10;
const QUOTA_COOKIE_NAME = 'vn_cn_guest_quota_used';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const countryCode = (searchParams.get('country') || 'VN').toUpperCase();
    const rawDirection = (searchParams.get('direction') || 'IMPORT').toUpperCase();
    const direction: Direction =
      rawDirection === 'EXPORT' ? Direction.EXPORT : Direction.IMPORT;
    const q = (searchParams.get('q') || '').trim();

    const currentUser = await getCurrentUser();

    // Trường hợp 1: Đã đăng nhập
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

      const hasQuotaLimit = !isSuperAdmin && currentUser.quotaTotal > 0;
      if (hasQuotaLimit && currentUser.quotaUsed >= currentUser.quotaTotal) {
        return NextResponse.json(
          {
            error: `Bạn đã dùng hết hạn mức tra cứu (${currentUser.quotaUsed}/${currentUser.quotaTotal} lượt).`,
            quota: {
              total: currentUser.quotaTotal,
              used: currentUser.quotaUsed,
              remaining: 0,
              isGuest: false,
            },
          },
          { status: 429 }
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

      let nextUsed = currentUser.quotaUsed;
      if (hasQuotaLimit) {
        const updated = await prisma.user.update({
          where: { id: currentUser.id },
          data: { quotaUsed: { increment: 1 } },
          select: { quotaUsed: true },
        });
        nextUsed = updated.quotaUsed;
      }

      return NextResponse.json({
        data: items,
        meta: { countryCode, direction, query: q, count: items.length },
        quota: {
          total: isSuperAdmin ? 999999 : currentUser.quotaTotal,
          used: nextUsed,
          remaining: isSuperAdmin
            ? 999999
            : currentUser.quotaTotal > 0
            ? Math.max(0, currentUser.quotaTotal - nextUsed)
            : 999999,
          isGuest: false,
        },
      });
    }

    // Trường hợp 2: Khách vãng lai (Freemium cookie)
    const allowedCountries = ['VN', 'CN'];
    if (!allowedCountries.includes(countryCode)) {
      return NextResponse.json(
        { error: 'Thị trường chưa được hỗ trợ. Hiện chỉ hỗ trợ VN và CN.' },
        { status: 400 }
      );
    }

    const usedFromCookie = Number(req.cookies.get(QUOTA_COOKIE_NAME)?.value || '0');
    const safeUsed = Number.isFinite(usedFromCookie) && usedFromCookie >= 0 ? usedFromCookie : 0;

    if (safeUsed >= FREE_GUEST_QUOTA) {
      return NextResponse.json(
        {
          error:
            'Bạn đã dùng hết hạn mức tra cứu miễn phí (10/10 lượt). Vui lòng đăng nhập hoặc nâng cấp tài khoản.',
          quota: {
            total: FREE_GUEST_QUOTA,
            used: safeUsed,
            remaining: 0,
            isGuest: true,
          },
        },
        { status: 429 }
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

    const nextUsed = safeUsed + 1;
    const res = NextResponse.json({
      data: items,
      meta: { countryCode, direction, query: q, count: items.length },
      quota: {
        total: FREE_GUEST_QUOTA,
        used: nextUsed,
        remaining: Math.max(0, FREE_GUEST_QUOTA - nextUsed),
        isGuest: true,
      },
    });

    res.cookies.set(QUOTA_COOKIE_NAME, String(nextUsed), {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
    });

    return res;
  } catch (err) {
    console.error('Lookup error:', err);
    return NextResponse.json(
      { error: 'Có lỗi xảy ra khi truy vấn dữ liệu biểu thuế.' },
      { status: 500 }
    );
  }
}