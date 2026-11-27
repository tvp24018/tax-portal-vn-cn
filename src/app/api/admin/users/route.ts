import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Role, UserStatus } from '@prisma/client';

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN_L1) {
      return NextResponse.json({ error: 'Không có quyền truy cập Admin Portal.' }, { status: 403 });
    }

    const whereClause =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : {
            OR: [{ id: currentUser.id }, { parentAdminId: currentUser.id }],
          };

    const users = await prisma.user.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        parentAdminId: true,
        allowedCountries: true,
        validUntil: true,
        maxDevices: true,
        maxSubAccounts: true,
        quotaTotal: true,
        quotaUsed: true,
        createdAt: true,
        billingLedgers: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    return NextResponse.json({ users });
  } catch (err) {
    console.error('GET /api/admin/users error:', err);
    return NextResponse.json({ error: 'Lỗi tải danh sách người dùng.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN_L1) {
      return NextResponse.json({ error: 'Không có quyền tạo tài khoản.' }, { status: 403 });
    }

    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || 'User@123456');
    const fullName = String(body.fullName || '').trim() || null;

    if (!email) {
      return NextResponse.json({ error: 'Email là bắt buộc.' }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Email này đã tồn tại trong hệ thống.' }, { status: 409 });
    }

    let role: Role = Role.USER_L2;
    let parentAdminId: string | null = currentUser.id;

    if (currentUser.role === Role.SUPER_ADMIN) {
      if (body.role === Role.ADMIN_L1 || body.role === Role.USER_L2 || body.role === Role.SUPER_ADMIN) {
        role = body.role;
      }
      parentAdminId = role === Role.USER_L2 ? (body.parentAdminId || currentUser.id) : null;
    } else {
      // ADMIN_L1 chỉ được tạo USER_L2 thuộc quyền quản lý của mình
      role = Role.USER_L2;
      parentAdminId = currentUser.id;

      const currentSubCount = await prisma.user.count({
        where: { parentAdminId: currentUser.id },
      });
      if (currentUser.maxSubAccounts > 0 && currentSubCount >= currentUser.maxSubAccounts) {
        return NextResponse.json(
          { error: `Bạn đã đạt giới hạn tài khoản con (${currentUser.maxSubAccounts}).` },
          { status: 400 }
        );
      }
    }

    const allowedCountries: string[] = Array.isArray(body.allowedCountries)
      ? body.allowedCountries.map((c: string) => String(c).toUpperCase())
      : ['VN', 'CN'];

    const status: UserStatus =
      body.status === UserStatus.SUSPENDED || body.status === UserStatus.EXPIRED
        ? body.status
        : UserStatus.ACTIVE;

    const quotaTotal = Math.max(0, Number(body.quotaTotal ?? 100) || 0);
    const maxDevices = Math.max(1, Number(body.maxDevices ?? 1) || 1);
    const maxSubAccounts =
      currentUser.role === Role.SUPER_ADMIN && role === Role.ADMIN_L1
        ? Math.max(0, Number(body.maxSubAccounts ?? 10) || 0)
        : 0;

    const daysValid = Math.max(1, Number(body.daysValid ?? 30) || 30);
    const validUntil = body.validUntil
      ? new Date(body.validUntil)
      : new Date(Date.now() + daysValid * 24 * 60 * 60 * 1000);

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName,
        role,
        status,
        parentAdminId,
        allowedCountries,
        validUntil,
        maxDevices,
        maxSubAccounts,
        quotaTotal,
        quotaUsed: 0,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        parentAdminId: true,
        allowedCountries: true,
        validUntil: true,
        maxDevices: true,
        maxSubAccounts: true,
        quotaTotal: true,
        quotaUsed: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error('POST /api/admin/users error:', err);
    return NextResponse.json({ error: 'Lỗi tạo tài khoản mới.' }, { status: 500 });
  }
}