import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { evaluateLoginAccess } from '@/lib/auth-guards';
import { isValidEmail, normalizeEmail } from '@/lib/email-validator';
import crypto from 'crypto';

function signSessionToken(payload: Record<string, unknown>, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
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
      include: {
        sessions: {
          orderBy: { lastSeenAt: 'asc' },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Email hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    if (String(user.status) === 'PENDING') {
      return NextResponse.json(
        { error: 'Tài khoản của bạn đang chờ quản trị viên kiểm tra và duyệt.' },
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

    const activeSessions = (user.sessions || []).map((s) => ({
      sessionId: s.id,
      deviceId: s.tokenHash,
      lastActiveAt: s.lastSeenAt,
    }));

    const currentRawToken = crypto.randomBytes(24).toString('hex');
    const currentTokenHash = hashToken(currentRawToken);

    const guard = evaluateLoginAccess(
      {
        id: user.id,
        email: user.email,
        status: user.status,
        validUntil: user.validUntil,
        maxDevices: user.maxDevices,
      },
      activeSessions.length,
      currentTokenHash,
      activeSessions.map((s) => s.deviceId),
      {
        evictOldestOnOverflow: false,
        activeSessions,
      }
    );

    if (!guard.allowed) {
      return NextResponse.json({ error: guard.error }, { status: 403 });
    }

    const createdSession = await prisma.userSession.create({
      data: {
        userId: user.id,
        tokenHash: currentTokenHash,
        userAgent: req.headers.get('user-agent') || 'unknown',
        lastSeenAt: new Date(),
      },
    });

    const secret = process.env.SESSION_SECRET || 'dev-fallback-secret-change-me';
    const cookieValue = signSessionToken(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
        sessionId: createdSession.id,
        rawToken: currentRawToken,
      },
      secret
    );

    const res = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        validUntil: user.validUntil,
        maxDevices: user.maxDevices,
      },
    });

    res.cookies.set('tax_portal_session', cookieValue, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    console.error('[auth/login] error:', err);
    return NextResponse.json(
      { error: 'Có lỗi xảy ra khi xử lý đăng nhập.' },
      { status: 500 }
    );
  }
}