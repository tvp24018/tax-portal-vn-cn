import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const [sessions, ledgers, subAccountsCount] = await Promise.all([
      prisma.userSession.findMany({
        where: { userId: currentUser.id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          userAgent: true,
          lastSeenAt: true,
          createdAt: true,
        },
      }),
      prisma.billingLedger.findMany({
        where: { userId: currentUser.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.user.count({
        where: { parentAdminId: currentUser.id },
      }),
    ]);

    return NextResponse.json({
      user: currentUser,
      sessions,
      ledgers,
      subAccountsCount,
    });
  } catch (err) {
    console.error('GET /api/account error:', err);
    return NextResponse.json({ error: 'Lỗi tải thông tin tài khoản.' }, { status: 500 });
  }
}