import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

function parseSessionCookie(raw?: string): { email?: string; role?: string } | null {
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw);
    const parsed = JSON.parse(decoded);
    if (parsed && typeof parsed === 'object') {
      return {
        email: typeof parsed.email === 'string' ? parsed.email : undefined,
        role: typeof parsed.role === 'string' ? parsed.role : undefined,
      };
    }
  } catch {
    // Ignore invalid JSON cookie
  }
  return null;
}

async function resolveCurrentActor(req: NextRequest): Promise<{
  email: string;
  role: string;
  authorized: boolean;
}> {
  try {
    const cookieStore = await cookies();
    const rawCookie =
      cookieStore.get('tax_portal_session')?.value ||
      cookieStore.get('vn_cn_tax_session')?.value ||
      req.cookies.get('tax_portal_session')?.value ||
      req.cookies.get('vn_cn_tax_session')?.value;

    const fromCookie = parseSessionCookie(rawCookie);
    if (fromCookie?.email) {
      const dbUser = await prisma.user.findUnique({
        where: { email: fromCookie.email.toLowerCase().trim() },
        select: { email: true, role: true, status: true },
      });
      if (dbUser && (dbUser.role === 'SUPER_ADMIN' || dbUser.role === 'ADMIN_L1')) {
        return {
          email: dbUser.email,
          role: dbUser.role,
          authorized: true,
        };
      }
    }
  } catch {
    // Fallback below
  }

  return {
    email: 'unknown',
    role: 'GUEST',
    authorized: false,
  };
}

export async function GET(req: NextRequest) {
  const actor = await resolveCurrentActor(req);
  if (!actor.authorized) {
    return NextResponse.json(
      { ok: false, error: 'Bạn không có quyền truy cập lịch sử hoạt động.' },
      { status: 403 }
    );
  }

  try {
    const searchParams = req.nextUrl.searchParams;
    const category = (searchParams.get('category') || 'ALL').trim();
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const dateFrom = (searchParams.get('dateFrom') || '').trim();
    const dateTo = (searchParams.get('dateTo') || '').trim();
    const limitParam = Number(searchParams.get('limit') || '200');
    const take = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 500) : 200;

    const whereClause: {
      category?: string;
      createdAt?: { gte?: Date; lte?: Date };
    } = {};

    if (category && category !== 'ALL') {
      whereClause.category = category;
    }

    if (dateFrom || dateTo) {
      whereClause.createdAt = {};
      if (dateFrom) {
        whereClause.createdAt.gte = new Date(`${dateFrom}T00:00:00.000+07:00`);
      }
      if (dateTo) {
        whereClause.createdAt.lte = new Date(`${dateTo}T23:59:59.999+07:00`);
      }
    }

    const rawLogs = await prisma.auditLog.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take,
    });

    const filtered = q
      ? rawLogs.filter((item) => {
          return (
            item.actorEmail.toLowerCase().includes(q) ||
            item.actorRole.toLowerCase().includes(q) ||
            item.action.toLowerCase().includes(q) ||
            (item.target || '').toLowerCase().includes(q) ||
            item.summary.toLowerCase().includes(q) ||
            (item.changes || '').toLowerCase().includes(q)
          );
        })
      : rawLogs;

    return NextResponse.json({
      ok: true,
      logs: filtered,
    });
  } catch (err) {
    console.error('[admin/audit-logs][GET] error:', err);
    return NextResponse.json(
      { ok: false, error: 'Không tải được lịch sử hoạt động.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const actor = await resolveCurrentActor(req);
  if (!actor.authorized) {
    return NextResponse.json(
      { ok: false, error: 'Không có quyền ghi lịch sử hoạt động.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const action = String(body?.action || 'ADMIN_ACTION').trim();
    const category = String(body?.category || 'HE_THONG').trim();
    const target = body?.target ? String(body.target).trim() : null;
    const summary = String(body?.summary || '').trim();
    const changes =
      body?.changes === undefined || body?.changes === null
        ? null
        : typeof body.changes === 'string'
          ? body.changes
          : JSON.stringify(body.changes, null, 2);

    if (!summary) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu nội dung mô tả thao tác.' },
        { status: 400 }
      );
    }

    const created = await prisma.auditLog.create({
      data: {
        action,
        category,
        actorEmail: actor.email,
        actorRole: actor.role,
        target,
        summary,
        changes,
      },
    });

    return NextResponse.json({ ok: true, log: created }, { status: 201 });
  } catch (err) {
    console.error('[admin/audit-logs][POST] error:', err);
    return NextResponse.json(
      { ok: false, error: 'Không ghi được lịch sử hoạt động.' },
      { status: 500 }
    );
  }
}