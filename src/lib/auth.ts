import crypto from 'crypto';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { Role, UserStatus } from '@prisma/client';

export const SESSION_COOKIE_NAME = 'vn_cn_tax_session';
export const LEGACY_SESSION_COOKIE_NAME = 'tax_portal_session';

export interface SessionPayload {
  userId: string;
  sessionId: string;
  role: Role;
  exp: number;
}

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.DATABASE_URL ||
    'dev-secret-change-me'
  );
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (
      !parsed.userId ||
      !parsed.sessionId ||
      !parsed.exp ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function readSessionCookieToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return (
    cookieStore.get(SESSION_COOKIE_NAME)?.value ||
    cookieStore.get(LEGACY_SESSION_COOKIE_NAME)?.value
  );
}

export async function registerDeviceSession(
  userId: string,
  role: Role,
  maxDevices: number,
  userAgent?: string | null
): Promise<{ token: string; revokedCount: number }> {
  const sessionId = crypto.randomUUID();
  const token = signSessionToken({ userId, sessionId, role });
  const tokenHash = hashToken(token);

  let revokedCount = 0;

  if (role !== Role.SUPER_ADMIN) {
    const limit = Math.max(1, maxDevices || 1);
    const existingSessions = await prisma.userSession.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    if (existingSessions.length >= limit) {
      const toRemoveCount = existingSessions.length - limit + 1;
      const toRemove = existingSessions.slice(0, toRemoveCount);
      revokedCount = toRemove.length;
      await prisma.userSession.deleteMany({
        where: { id: { in: toRemove.map((s) => s.id) } },
      });
    }
  }

  await prisma.userSession.create({
    data: {
      id: sessionId,
      userId,
      tokenHash,
      userAgent: userAgent ? userAgent.slice(0, 255) : null,
    },
  });

  return { token, revokedCount };
}

export async function revokeCurrentDeviceSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = await readSessionCookieToken();
  const session = verifySessionToken(token);
  if (session?.sessionId) {
    await prisma.userSession.deleteMany({
      where: { id: session.sessionId },
    });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(LEGACY_SESSION_COOKIE_NAME);
}

export async function getCurrentUser() {
  const token = await readSessionCookieToken();
  const session = verifySessionToken(token);
  if (!session) return null;

  const dbSession = await prisma.userSession.findUnique({
    where: { id: session.sessionId },
  });
  if (!dbSession || dbSession.tokenHash !== hashToken(token!)) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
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
    },
  });

  if (!user) return null;

  if (
    user.status === UserStatus.ACTIVE &&
    user.validUntil &&
    new Date(user.validUntil) < new Date()
  ) {
    await prisma.user.update({
      where: { id: user.id },
      data: { status: UserStatus.EXPIRED },
    });
    return { ...user, status: UserStatus.EXPIRED };
  }

  return user;
}