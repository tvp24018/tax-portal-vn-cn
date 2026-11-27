import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isValidEmail, normalizeEmail } from '@/lib/email-validator';
import crypto from 'crypto';

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName || '').trim();
    const email = normalizeEmail(body.email);
    const password = String(body.password || '');
    const companyOrNote = String(body.note || '').trim();

    if (!fullName) {
      return NextResponse.json(
        { error: 'Vui lòng nhập họ và tên.' },
        { status: 400 }
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: 'Địa chỉ email không đúng cú pháp (ví dụ: ten@congty.com).' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Mật khẩu phải có ít nhất 6 ký tự.' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, status: true },
    });

    if (existing) {
      if (String(existing.status) === 'PENDING') {
        return NextResponse.json(
          { error: 'Email này đã gửi đăng ký và đang chờ quản trị viên duyệt.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'Email này đã tồn tại trên hệ thống.' },
        { status: 409 }
      );
    }

    const created = await prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash: hashPassword(password),
        role: 'USER_L2',
        status: 'PENDING',
        maxDevices: 1,
        maxSubAccounts: 0,
        quotaTotal: 100,
        quotaUsed: 0,
        ...(companyOrNote
          ? {
              billingLedgers: {
                create: {
                  amount: 0,
                  currency: 'VND',
                  planName: 'HOME_REGISTER',
                  note: companyOrNote,
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message:
          'Đăng ký thành công. Hồ sơ của bạn đã được chuyển tới quản trị viên để kiểm tra và duyệt.',
        user: created,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[auth/register] error:', err);
    return NextResponse.json(
      { error: 'Không thể hoàn tất đăng ký lúc này.' },
      { status: 500 }
    );
  }
}