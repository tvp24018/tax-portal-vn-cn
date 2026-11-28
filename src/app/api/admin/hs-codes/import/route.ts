import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Direction, Role } from '@prisma/client';
import { cleanCellValue, extractFtaMap, parseTemplateRowsFromBuffer } from '@/lib/hs-template';

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentUser();
    if (!actor || (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.ADMIN_L1)) {
      return NextResponse.json({ error: 'Không có quyền quản trị.' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const countryCode = cleanCellValue(formData.get('countryCode') || 'VN').toUpperCase();

    if (!file) {
      return NextResponse.json({ error: 'Vui lòng chọn file mẫu (.xlsx hoặc .csv).' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const parsed = parseTemplateRowsFromBuffer(arrayBuffer);

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy dòng dữ liệu hợp lệ (từ dòng 3 trở đi có Mã hàng).' },
        { status: 400 }
      );
    }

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

    let successCount = 0;
    const errors: Array<{ row: number; hsCode?: string; message: string }> = [];

    for (const item of parsed.rows) {
      try {
        const d = item.data;
        const hsCode = d.hsCode;
        const descriptionVi = d.descriptionVi || `Mã HS ${hsCode}`;
        const descriptionEn = d.descriptionEn || null;
        const unit = d.unitVi || d.unitEn || null;

        const hsRecord = await prisma.hsCode.upsert({
          where: {
            countryCode_hsCode: { countryCode, hsCode },
          },
          update: {
            descriptionVi,
            descriptionEn,
            unit,
            templateData: d,
          },
          create: {
            countryCode,
            hsCode,
            descriptionVi,
            descriptionEn,
            unit,
            templateData: d,
          },
        });

        const ftaMap = extractFtaMap(d);
        if (d.nkTtRate || d.nkMfnRate || d.vatRate || d.specialTaxRate || Object.keys(ftaMap).length > 0) {
          const existingImport = await prisma.taxRate.findFirst({
            where: { hsCodeId: hsRecord.id, direction: Direction.IMPORT },
          });
          const importPayload = {
            direction: Direction.IMPORT,
            mfnRate: d.nkMfnRate || null,
            ftaRates: Object.keys(ftaMap).length > 0 ? ftaMap : undefined,
            vatRate: d.vatRate || null,
            specialTax: d.specialTaxRate || null,
            policyNote: d.hsPolicy || null,
            legalBasis: d.nkMfnDoc || d.nkTtDoc || d.vatDoc || null,
          };
          if (existingImport) {
            await prisma.taxRate.update({ where: { id: existingImport.id }, data: importPayload });
          } else {
            await prisma.taxRate.create({ data: { hsCodeId: hsRecord.id, ...importPayload } });
          }
        }

        if (d.exportRate || d.xkCptppRate || d.xkEvRate || d.xkUkvRate || d.envTaxRate) {
          const existingExport = await prisma.taxRate.findFirst({
            where: { hsCodeId: hsRecord.id, direction: Direction.EXPORT },
          });
          const exportPayload = {
            direction: Direction.EXPORT,
            exportRate: d.exportRate || null,
            vatRate: d.vatRate || null,
            specialTax: d.envTaxRate || null,
            policyNote: d.hsPolicy || null,
            legalBasis: d.exportDoc || null,
          };
          if (existingExport) {
            await prisma.taxRate.update({ where: { id: existingExport.id }, data: exportPayload });
          } else {
            await prisma.taxRate.create({ data: { hsCodeId: hsRecord.id, ...exportPayload } });
          }
        }

        successCount++;
      } catch (rowErr) {
        errors.push({
          row: item.rowNumber,
          hsCode: item.data.hsCode,
          message: rowErr instanceof Error ? rowErr.message : 'Lỗi ghi dòng dữ liệu',
        });
      }
    }

    return NextResponse.json({
      ok: true,
      totalCols: parsed.totalCols,
      processedRows: parsed.rows.length,
      successCount,
      failedCount: errors.length,
      errors: errors.slice(0, 30),
    });
  } catch (err) {
    console.error('[admin/hs-codes/import][POST] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi xử lý file import.' },
      { status: 500 }
    );
  }
}