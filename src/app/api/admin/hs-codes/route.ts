import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Role, UserStatus } from '@prisma/client';
import { cleanCellValue, normalizeHsCode } from '@/lib/hs-template';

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

    const hsRecord = await prisma.hsCode.upsert({
      where: {
        countryCode_hsCode: { countryCode, hsCode },
      },
      update: {
        descriptionVi,
        descriptionEn,
        unit,
        templateData,
      } as never,
      create: {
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