import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE_NAME, registerDeviceSession } from '@/lib/auth';
import { UserStatus } from '@prisma/client';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ email và mật khẩu.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Email hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: 'Email hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    if (user.status === UserStatus.SUSPENDED) {
      return NextResponse.json(
        { error: 'Tài khoản đang bị tạm khóa. Vui lòng liên hệ quản trị viên.' },
        { status: 403 }
      );
    }

    if (user.validUntil && new Date(user.validUntil) < new Date()) {
      if (user.status !== UserStatus.EXPIRED) {
        await prisma.user.update({
          where: { id: user.id },
          data: { status: UserStatus.EXPIRED },
        });
      }
      return NextResponse.json(
        { error: 'Tài khoản đã hết hạn sử dụng. Vui lòng gia hạn để tiếp tục.' },
        { status: 403 }
      );
    }

    const userAgent = req.headers.get('user-agent');
    const { token, revokedCount } = await registerDeviceSession(
      user.id,
      user.role,
      user.maxDevices,
      userAgent
    );

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        allowedCountries: user.allowedCountries,
        validUntil: user.validUntil,
        maxDevices: user.maxDevices,
        quotaTotal: user.quotaTotal,
        quotaUsed: user.quotaUsed,
      },
      revokedOldSessions: revokedCount,
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: 'Có lỗi xảy ra khi đăng nhập.' },
      { status: 500 }
    );
  }
}