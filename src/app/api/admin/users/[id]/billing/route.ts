import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Role, UserStatus } from '@prisma/client';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN_L1) {
      return NextResponse.json({ error: 'Không có quyền thực hiện thao tác này.' }, { status: 403 });
    }

    const { id } = await context.params;
    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 });
    }

    if (currentUser.role === Role.ADMIN_L1 && targetUser.parentAdminId !== currentUser.id) {
      return NextResponse.json(
        { error: 'ADMIN_L1 chỉ có thể điều chỉnh tài khoản con trực thuộc.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const quotaDelta = Number(body.quotaDelta ?? 0) || 0;
    const daysDelta = Number(body.daysDelta ?? 0) || 0;
    const amount = Number(body.amount ?? 0) || 0;
    const currency = String(body.currency || 'VND').toUpperCase();
    const planName = body.planName ? String(body.planName).trim() : null;
    const note = body.note ? String(body.note).trim() : null;

    const nextQuotaTotal = Math.max(0, targetUser.quotaTotal + quotaDelta);

    const baseDate =
      targetUser.validUntil && new Date(targetUser.validUntil) > new Date()
        ? new Date(targetUser.validUntil)
        : new Date();
    const nextValidUntil =
      daysDelta !== 0
        ? new Date(baseDate.getTime() + daysDelta * 24 * 60 * 60 * 1000)
        : targetUser.validUntil;

    let nextStatus: UserStatus =
      body.status && Object.values(UserStatus).includes(body.status)
        ? body.status
        : targetUser.status;

    if (daysDelta > 0 && nextStatus === UserStatus.EXPIRED) {
      nextStatus = UserStatus.ACTIVE;
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: targetUser.id },
        data: {
          quotaTotal: nextQuotaTotal,
          validUntil: nextValidUntil,
          status: nextStatus,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          status: true,
          allowedCountries: true,
          validUntil: true,
          maxDevices: true,
          maxSubAccounts: true,
          quotaTotal: true,
          quotaUsed: true,
        },
      });

      const ledger = await tx.billingLedger.create({
        data: {
          userId: targetUser.id,
          amount,
          currency,
          planName,
          quotaDelta,
          daysDelta,
          note:
            note ||
            `Cập nhật quota ${quotaDelta >= 0 ? `+${quotaDelta}` : quotaDelta}, gia hạn ${
              daysDelta >= 0 ? `+${daysDelta}` : daysDelta
            } ngày`,
        },
      });

      return { user: updatedUser, ledger };
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error('POST /api/admin/users/[id]/billing error:', err);
    return NextResponse.json({ error: 'Lỗi cập nhật quota/công nợ.' }, { status: 500 });
  }
}