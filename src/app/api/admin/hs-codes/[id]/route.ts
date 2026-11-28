import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Role, UserStatus } from '@prisma/client';

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentUser();
    if (!actor || (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.ADMIN_L1)) {
      return NextResponse.json({ error: 'Không có quyền quản trị.' }, { status: 401 });
    }

    if (actor.status !== UserStatus.ACTIVE) {
      return NextResponse.json(
        { error: 'Tài khoản quản trị chưa kích hoạt hoặc đã hết hạn.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const cleanId = String(id || '').trim();
    if (!cleanId) {
      return NextResponse.json({ error: 'Thiếu mã bản ghi HS Code cần xóa.' }, { status: 400 });
    }

    const existing = await prisma.hsCode.findUnique({
      where: { id: cleanId },
      select: { id: true, hsCode: true, countryCode: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Không tìm thấy bản ghi HS Code trên hệ thống.' },
        { status: 404 }
      );
    }

    await prisma.hsCode.delete({
      where: { id: cleanId },
    });

    return NextResponse.json({
      ok: true,
      deleted: existing,
    });
  } catch (err) {
    console.error('[admin/hs-codes/[id]][DELETE] error:', err);
    return NextResponse.json({ error: 'Không thể xóa mã HS Code.' }, { status: 500 });
  }
}