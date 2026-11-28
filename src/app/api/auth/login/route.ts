import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isValidEmail, normalizeEmail } from '@/lib/email-validator';
import {
  LEGACY_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  getSessionSecret,
  hashToken,
} from '@/lib/auth';
import { UserStatus } from '@prisma/client';
import crypto from 'crypto';

function signLoginToken(
  payload: {
    userId: string;
    email: string;
    role: string;
    sessionId: string;
  },
  secret: string,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const fullPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = normalizeEmail(body.email);
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ email và mật khẩu.' },
        { status: 400 }
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: 'Địa chỉ email không đúng cú pháp.' },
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

    if (user.status === UserStatus.PENDING) {
      return NextResponse.json(
        { error: 'Tài khoản của bạn đang chờ quản trị viên kiểm tra và duyệt.' },
        { status: 403 }
      );
    }

    if (user.status === UserStatus.SUSPENDED) {
      return NextResponse.json(
        { error: 'Tài khoản của bạn đã bị tạm khóa.' },
        { status: 403 }
      );
    }

    if (user.validUntil && new Date(user.validUntil) < new Date()) {
      if (user.status === UserStatus.ACTIVE) {
        await prisma.user.update({
          where: { id: user.id },
          data: { status: UserStatus.EXPIRED },
        });
      }
      return NextResponse.json(
        { error: 'Tài khoản của bạn đã hết thời hạn sử dụng.' },
        { status: 403 }
      );
    }

    let passwordValid = false;
    if (user.passwordHash && user.passwordHash.includes(':')) {
      const [salt, originalHash] = user.passwordHash.split(':');
      const derived = crypto.scryptSync(password, salt, 64).toString('hex');
      passwordValid = crypto.timingSafeEqual(
        Buffer.from(derived, 'hex'),
        Buffer.from(originalHash, 'hex')
      );
    } else if (user.passwordHash) {
      passwordValid = user.passwordHash === password;
    }

    if (!passwordValid) {
      return NextResponse.json(
        { error: 'Email hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    // Chỉ cho phép 1 thiết bị hoạt động đồng thời; khi đăng nhập ở thiết bị mới sẽ xóa phiên cũ
    await prisma.userSession.deleteMany({
      where: { userId: user.id },
    });

    const sessionId = crypto.randomUUID();
    const secret = getSessionSecret();
    const cookieValue = signLoginToken(
      {
        userId: user.id,
        email: user.email,
        role: String(user.role),
        sessionId,
      },
      secret
    );
    const cookieTokenHash = hashToken(cookieValue);

    await prisma.userSession.create({
      data: {
        id: sessionId,
        userId: user.id,
        tokenHash: cookieTokenHash,
        userAgent: (req.headers.get('user-agent') || 'unknown').slice(0, 255),
        lastSeenAt: new Date(),
      },
    });

    const res = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        validUntil: user.validUntil,
        maxDevices: 1,
      },
    });

    const isHttps = req.nextUrl.protocol === 'https:';
    const cookieOptions = {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: isHttps,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    };

    res.cookies.set(SESSION_COOKIE_NAME, cookieValue, cookieOptions);
    res.cookies.set(LEGACY_SESSION_COOKIE_NAME, cookieValue, cookieOptions);

    return res;
  } catch (err) {
    console.error('[auth/login] error:', err);
    return NextResponse.json(
      { error: 'Có lỗi xảy ra khi xử lý đăng nhập.' },
      { status: 500 }
    );
  }
}