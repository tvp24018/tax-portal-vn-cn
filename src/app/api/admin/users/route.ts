import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canManageRole, resolveMaxDevicesByActor } from '@/lib/auth-guards';
import { isValidEmail, normalizeEmail } from '@/lib/email-validator';
import type { Role, UserStatus } from '@prisma/client';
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

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function mapRoleToSchema(raw?: unknown): Role {
  const upper = String(raw || 'USER_L2').trim().toUpperCase();
  if (upper === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (upper === 'ADMIN' || upper === 'ADMIN_L1') return 'ADMIN_L1';
  return 'USER_L2';
}

function mapStatusToSchema(raw?: unknown): UserStatus {
  const upper = String(raw || 'ACTIVE').trim().toUpperCase();
  if (upper === 'PENDING') return 'PENDING';
  if (upper === 'SUSPENDED' || upper === 'INACTIVE' || upper === 'REJECTED') {
    return 'SUSPENDED';
  }
  if (upper === 'EXPIRED') return 'EXPIRED';
  return 'ACTIVE';
}

export async function GET(req: NextRequest) {
  try {
    const secret = process.env.SESSION_SECRET || 'dev-fallback-secret-change-me';
    const token = req.cookies.get('tax_portal_session')?.value;
    const actor = verifySessionToken(token, secret);

    if (!actor || (actor.role !== 'SUPER_ADMIN' && actor.role !== 'ADMIN_L1')) {
      return NextResponse.json({ error: 'Không có quyền truy cập.' }, { status: 401 });
    }

    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        validUntil: true,
        maxDevices: true,
        maxSubAccounts: true,
        quotaTotal: true,
        quotaUsed: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ ok: true, users });
  } catch (err) {
    console.error('[admin/users][GET] error:', err);
    return NextResponse.json({ error: 'Lỗi tải danh sách người dùng.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.SESSION_SECRET || 'dev-fallback-secret-change-me';
    const token = req.cookies.get('tax_portal_session')?.value;
    const actor = verifySessionToken(token, secret);

    if (!actor || (actor.role !== 'SUPER_ADMIN' && actor.role !== 'ADMIN_L1')) {
      return NextResponse.json(
        { error: 'Vui lòng đăng nhập quản trị trước.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const email = normalizeEmail(body.email);
    const rawPassword = String(body.password || '');
    const targetRole = mapRoleToSchema(body.role);

    if (!email) {
      return NextResponse.json({ error: 'Thiếu email tài khoản.' }, { status: 400 });
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: 'Địa chỉ email không đúng cú pháp.' },
        { status: 400 }
      );
    }

    if (!canManageRole(actor.role, targetRole)) {
      return NextResponse.json(
        { error: 'Bạn không có quyền quản lý hoặc tạo tài khoản ở cấp bậc này.' },
        { status: 403 }
      );
    }

    const enforcedMaxDevices = resolveMaxDevicesByActor(actor.role, body.maxDevices);
    const normalizedStatus = mapStatusToSchema(body.status);

    const rawDate = body.validUntil || body.expiresAt;
    const parsedExpiry = rawDate ? new Date(String(rawDate)) : null;
    const validUntil =
      parsedExpiry && !Number.isNaN(parsedExpiry.getTime()) ? parsedExpiry : null;

    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      if (!canManageRole(actor.role, existing.role)) {
        return NextResponse.json(
          { error: 'Bạn không có quyền chỉnh sửa tài khoản có cấp bậc cao hơn hoặc ngang hàng.' },
          { status: 403 }
        );
      }

      const updated = await prisma.user.update({
        where: { id: existing.id },
        data: {
          fullName:
            body.fullName || body.name
              ? String(body.fullName || body.name).trim()
              : existing.fullName,
          ...(rawPassword ? { passwordHash: hashPassword(rawPassword) } : {}),
          role: targetRole,
          status: normalizedStatus,
          validUntil,
          maxDevices: enforcedMaxDevices,
        },
      });

      return NextResponse.json({ ok: true, id: updated.id, user: updated });
    }

    const created = await prisma.user.create({
      data: {
        email,
        fullName:
          body.fullName || body.name ? String(body.fullName || body.name).trim() : null,
        passwordHash: hashPassword(rawPassword || crypto.randomBytes(12).toString('hex')),
        role: targetRole,
        status: normalizedStatus,
        parentAdminId: actor.userId || null,
        validUntil,
        maxDevices: enforcedMaxDevices,
        quotaTotal: Number(body.quotaTotal ?? 100),
        quotaUsed: 0,
      },
    });

    return NextResponse.json({ ok: true, id: created.id, user: created }, { status: 201 });
  } catch (err) {
    console.error('[admin/users][POST] error:', err);
    return NextResponse.json({ error: 'Không thể lưu tài khoản.' }, { status: 500 });
  }
}