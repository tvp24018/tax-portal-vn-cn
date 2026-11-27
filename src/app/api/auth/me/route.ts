import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

interface SessionPayload {
  userId?: string;
  email?: string;
  role?: string;
  sessionId?: string;
  rawToken?: string;
}

function verifySessionToken(token: string | undefined, secret: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const secret = process.env.SESSION_SECRET || 'dev-fallback-secret-change-me';
    const token = req.cookies.get('tax_portal_session')?.value;
    const payload = verifySessionToken(token, secret);

    if (!payload?.userId) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        validUntil: true,
        maxDevices: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 401 });
    }

    return NextResponse.json({ ok: true, user });
  } catch (err) {
    console.error('[auth/me] error:', err);
    return NextResponse.json({ error: 'Lỗi xác thực phiên.' }, { status: 500 });
  }
}