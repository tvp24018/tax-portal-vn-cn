import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const updateData: {
      isRead?: boolean;
      status?: string;
      resolvedAt?: Date | null;
      resolvedBy?: string | null;
    } = {};

    if (typeof body.isRead === 'boolean') {
      updateData.isRead = body.isRead;
    }

    if (body.status === 'RESOLVED' || body.status === 'PENDING') {
      updateData.status = body.status;
      updateData.isRead = true;
      updateData.resolvedAt = body.status === 'RESOLVED' ? new Date() : null;
      updateData.resolvedBy =
        body.status === 'RESOLVED'
          ? String(body.resolvedBy || 'tvp24018@gmail.com')
          : null;
    }

    const updated = await prisma.hsFeedback.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error('PATCH /api/feedback/[id] error:', error);
    return NextResponse.json(
      { error: 'Không thể cập nhật trạng thái phản ánh.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.hsFeedback.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/feedback/[id] error:', error);
    return NextResponse.json(
      { error: 'Không thể xóa phản ánh.' },
      { status: 500 }
    );
  }
}