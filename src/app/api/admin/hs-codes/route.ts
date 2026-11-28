import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Role, UserStatus } from '@prisma/client';
import { cleanCellValue, normalizeHsCode } from '@/lib/hs-template';

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentUser();
    if (!actor || (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.ADMIN_L1)) {
      return NextResponse.json({ error: 'Không có quyền quản trị.' }, { status: 401 });
    }

    if (actor.status !== UserStatus.ACTIVE) {
      return NextResponse.json(
        { error: 'Tài khoản quản trị chưa kích hoạt hoặc đã hết hạn.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const countryCode = cleanCellValue(searchParams.get('countryCode') || '').toUpperCase();
    const q = cleanCellValue(searchParams.get('q') || '').toLowerCase();
    const unitFilter = cleanCellValue(searchParams.get('unit') || '').toLowerCase();
    const templateField = cleanCellValue(searchParams.get('field') || '');
    const templateValue = cleanCellValue(searchParams.get('fieldValue') || '').toLowerCase();
    const limit = Math.min(Math.max(Number(searchParams.get('limit') || 200), 1), 1000);

    const totalSystemHsCodes = await prisma.hsCode.count();

    const whereClause: Record<string, unknown> = {};
    if (countryCode && countryCode !== 'ALL') {
      whereClause.countryCode = countryCode;
    }

    const rawItems = await prisma.hsCode.findMany({
      where: whereClause,
      orderBy: { updatedAt: 'desc' },
      take: 1000,
    });

    const filtered = rawItems.filter((item) => {
      const tpl =
        item.templateData && typeof item.templateData === 'object'
          ? (item.templateData as Record<string, unknown>)
          : {};

      if (q) {
        const hay = [
          item.hsCode,
          item.descriptionVi,
          item.descriptionEn || '',
          item.unit || '',
          ...Object.values(tpl).map((v) => (v == null ? '' : String(v))),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (unitFilter) {
        const unitHay = `${item.unit || ''} ${String(tpl.unitVi || '')} ${String(tpl.unitEn || '')}`.toLowerCase();
        if (!unitHay.includes(unitFilter)) return false;
      }

      if (templateField && templateValue) {
        const val = tpl[templateField];
        if (val == null || !String(val).toLowerCase().includes(templateValue)) {
          return false;
        }
      }

      return true;
    });

    return NextResponse.json({
      ok: true,
      totalSystemHsCodes,
      totalFiltered: filtered.length,
      items: filtered.slice(0, limit),
    });
  } catch (err) {
    console.error('[admin/hs-codes][GET] error:', err);
    return NextResponse.json({ error: 'Không thể tải danh sách HS Code.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentUser();
    if (!actor || (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.ADMIN_L1)) {
      return NextResponse.json({ error: 'Không có quyền quản trị.' }, { status: 401 });
    }

    if (actor.status !== UserStatus.ACTIVE) {
      return NextResponse.json(
        { error: 'Tài khoản quản trị chưa kích hoạt hoặc đã hết hạn.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const countryCode = cleanCellValue(body.countryCode || 'VN').toUpperCase();
    const hsCode = normalizeHsCode(body.hsCode);
    const templateData: Record<string, string> =
      body.templateData && typeof body.templateData === 'object' ? body.templateData : {};

    if (!hsCode) {
      return NextResponse.json({ error: 'Vui lòng nhập Mã hàng (HS Code).' }, { status: 400 });
    }

    const existed = await prisma.hsCode.findUnique({
      where: {
        countryCode_hsCode: { countryCode, hsCode },
      },
      select: { id: true },
    });

    if (existed) {
      return NextResponse.json(
        {
          error: `Mã HS ${hsCode} (${countryCode}) cập nhật không thành công do đã tồn tại trong hệ thống.`,
        },
        { status: 409 }
      );
    }

    const descriptionVi =
      cleanCellValue(body.descriptionVi) ||
      cleanCellValue(templateData.descriptionVi) ||
      `Mã HS ${hsCode}`;
    const descriptionEn =
      cleanCellValue(body.descriptionEn) || cleanCellValue(templateData.descriptionEn) || null;
    const unit =
      cleanCellValue(body.unit) ||
      cleanCellValue(templateData.unitVi) ||
      cleanCellValue(templateData.unitEn) ||
      null;

    templateData.hsCode = hsCode;
    templateData.descriptionVi = descriptionVi;
    if (descriptionEn) templateData.descriptionEn = descriptionEn;
    if (unit) templateData.unitVi = unit;

    await prisma.country.upsert({
      where: { code: countryCode },
      update: {},
      create: {
        code: countryCode,
        nameVi: countryCode === 'VN' ? 'Việt Nam' : countryCode === 'CN' ? 'Trung Quốc' : countryCode,
        nameEn: countryCode,
        currency: countryCode === 'VN' ? 'VND' : countryCode === 'CN' ? 'CNY' : 'USD',
      },
    });

    const hsRecord = await prisma.hsCode.create({
      data: {
        countryCode,
        hsCode,
        descriptionVi,
        descriptionEn,
        unit,
        templateData,
      } as never,
    });

    return NextResponse.json({ ok: true, id: hsRecord.id, hsCode: hsRecord });
  } catch (err) {
    console.error('[admin/hs-codes][POST] error:', err);
    return NextResponse.json({ error: 'Không thể lưu nội dung HS Code.' }, { status: 500 });
  }
}