import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    const where =
      status === 'PENDING' || status === 'RESOLVED' ? { status } : undefined;

    const items = await prisma.hsFeedback.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    const unreadCount = await prisma.hsFeedback.count({
      where: { isRead: false },
    });

    const pendingCount = await prisma.hsFeedback.count({
      where: { status: 'PENDING' },
    });

    return NextResponse.json({
      data: items,
      stats: { unreadCount, pendingCount, total: items.length },
    });
  } catch (error) {
    console.error('GET /api/feedback error:', error);
    return NextResponse.json(
      { error: 'Không thể tải danh sách phản ánh.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const description = String(body.description || '').trim();

    if (!description) {
      return NextResponse.json(
        { error: 'Vui lòng nhập nội dung chi tiết thông tin sai hoặc thiếu.' },
        { status: 400 }
      );
    }

    const created = await prisma.hsFeedback.create({
      data: {
        countryCode: String(body.countryCode || 'VN').trim() || 'VN',
        direction: body.direction ? String(body.direction).trim() : null,
        hsCode: body.hsCode ? String(body.hsCode).trim() : null,
        queryText: body.queryText ? String(body.queryText).trim() : null,
        issueType: String(body.issueType || 'WRONG_DATA').trim(),
        description,
        contactEmail: body.contactEmail ? String(body.contactEmail).trim() : null,
        status: 'PENDING',
        isRead: false,
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error('POST /api/feedback error:', error);
    return NextResponse.json(
      { error: 'Không thể gửi phản ánh lúc này.' },
      { status: 500 }
    );
  }
}