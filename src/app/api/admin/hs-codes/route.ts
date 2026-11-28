import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Direction, Role } from '@prisma/client';
import { cleanCellValue, extractFtaMap, normalizeHsCode } from '@/lib/hs-template';

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentUser();
    if (!actor || (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.ADMIN_L1)) {
      return NextResponse.json({ error: 'Không có quyền quản trị.' }, { status: 401 });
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

    // Đảm bảo Country tồn tại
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
      },
      create: {
        countryCode,
        hsCode,
        descriptionVi,
        descriptionEn,
        unit,
        templateData,
      },
    });

    // Đồng bộ bản ghi TaxRate cho IMPORT & EXPORT nếu có số liệu trong templateData
    const ftaMap = extractFtaMap(templateData);
    const hasImportInfo =
      templateData.nkTtRate ||
      templateData.nkMfnRate ||
      templateData.vatRate ||
      templateData.specialTaxRate ||
      Object.keys(ftaMap).length > 0;

    if (hasImportInfo) {
      const existingImport = await prisma.taxRate.findFirst({
        where: { hsCodeId: hsRecord.id, direction: Direction.IMPORT },
      });
      const importPayload = {
        direction: Direction.IMPORT,
        mfnRate: templateData.nkMfnRate || null,
        ftaRates: Object.keys(ftaMap).length > 0 ? ftaMap : undefined,
        vatRate: templateData.vatRate || null,
        specialTax: templateData.specialTaxRate || null,
        policyNote: templateData.hsPolicy || null,
        legalBasis:
          templateData.nkMfnDoc || templateData.nkTtDoc || templateData.vatDoc || null,
      };
      if (existingImport) {
        await prisma.taxRate.update({ where: { id: existingImport.id }, data: importPayload });
      } else {
        await prisma.taxRate.create({ data: { hsCodeId: hsRecord.id, ...importPayload } });
      }
    }

    const hasExportInfo =
      templateData.exportRate ||
      templateData.xkCptppRate ||
      templateData.xkEvRate ||
      templateData.xkUkvRate ||
      templateData.envTaxRate;

    if (hasExportInfo) {
      const existingExport = await prisma.taxRate.findFirst({
        where: { hsCodeId: hsRecord.id, direction: Direction.EXPORT },
      });
      const exportPayload = {
        direction: Direction.EXPORT,
        exportRate: templateData.exportRate || null,
        vatRate: templateData.vatRate || null,
        specialTax: templateData.envTaxRate || null,
        policyNote: templateData.hsPolicy || null,
        legalBasis: templateData.exportDoc || null,
      };
      if (existingExport) {
        await prisma.taxRate.update({ where: { id: existingExport.id }, data: exportPayload });
      } else {
        await prisma.taxRate.create({ data: { hsCodeId: hsRecord.id, ...exportPayload } });
      }
    }

    return NextResponse.json({ ok: true, id: hsRecord.id, hsCode: hsRecord });
  } catch (err) {
    console.error('[admin/hs-codes][POST] error:', err);
    return NextResponse.json({ error: 'Không thể lưu nội dung HS Code.' }, { status: 500 });
  }
}