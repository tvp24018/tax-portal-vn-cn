import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Role, UserStatus } from '@prisma/client';
import { cleanCellValue, parseTemplateRowsFromBuffer } from '@/lib/hs-template';

function normalizeEightDigitHsCode(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\D+/g, '')
    .trim();
}

function buildBufferFromRows(
  headerRow1: unknown[],
  headerRow2: unknown[],
  rows: unknown[][]
): ArrayBuffer {
  const aoa: unknown[][] = [headerRow1, headerRow2, ...rows];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  const out = new ArrayBuffer(buf.byteLength);
  new Uint8Array(out).set(buf);
  return out;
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

    const contentType = req.headers.get('content-type') || '';
    let arrayBuffer: ArrayBuffer;
    let countryCode = 'VN';
    let rowNumberOffset = 0;

    if (contentType.includes('application/json')) {
      const body = (await req.json()) as {
        countryCode?: string;
        headerRow1?: unknown[];
        headerRow2?: unknown[];
        rows?: unknown[][];
        startRowNumber?: number;
      };

      countryCode = cleanCellValue(body.countryCode || 'VN').toUpperCase() || 'VN';
      const batchRows = Array.isArray(body.rows) ? body.rows : [];
      if (batchRows.length === 0) {
        return NextResponse.json(
          { error: 'Không tìm thấy dòng dữ liệu hợp lệ trong lô import.' },
          { status: 400 }
        );
      }

      const h1 = Array.isArray(body.headerRow1) ? body.headerRow1 : [];
      const h2 = Array.isArray(body.headerRow2) ? body.headerRow2 : [];
      arrayBuffer = buildBufferFromRows(h1, h2, batchRows);

      const targetStartRow =
        typeof body.startRowNumber === 'number' && body.startRowNumber >= 3
          ? body.startRowNumber
          : 3;
      rowNumberOffset = targetStartRow - 3;
    } else {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      countryCode = cleanCellValue(formData.get('countryCode') || 'VN').toUpperCase() || 'VN';

      if (!file) {
        return NextResponse.json(
          { error: 'Vui lòng chọn file mẫu (.xlsx hoặc .csv).' },
          { status: 400 }
        );
      }

      arrayBuffer = await file.arrayBuffer();
    }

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

    const candidateCodes = Array.from(
      new Set(
        parsed.rows
          .map((r) => normalizeEightDigitHsCode(r.data.hsCode))
          .filter((code) => /^\d{8}$/.test(code))
      )
    );

    const existingRecords = candidateCodes.length
      ? await prisma.hsCode.findMany({
          where: {
            countryCode,
            hsCode: { in: candidateCodes },
          },
          select: { hsCode: true },
        })
      : [];

    const existingSet = new Set(existingRecords.map((r) => r.hsCode));
    const seenInBatchSet = new Set<string>();

    let successCount = 0;
    const duplicateRows: Array<{ row: number; hsCode: string; message: string }> = [];
    const errors: Array<{ row: number; hsCode?: string; message: string }> = [];

    for (const item of parsed.rows) {
      const rowNum = item.rowNumber + rowNumberOffset;
      const hsCode = normalizeEightDigitHsCode(item.data.hsCode);

      if (!/^\d{8}$/.test(hsCode)) {
        errors.push({
          row: rowNum,
          hsCode: String(item.data.hsCode || ''),
          message: `Dòng ${rowNum}: Mã HS "${item.data.hsCode || ''}" không phải mã HS 8 chữ số hợp lệ.`,
        });
        continue;
      }

      if (existingSet.has(hsCode) || seenInBatchSet.has(hsCode)) {
        const msg = `Dòng ${rowNum} đã tồn tại trên hệ thống nên cả hàng đó không được cập nhật. Nhờ người cập nhật kiểm tra lại.`;
        duplicateRows.push({
          row: rowNum,
          hsCode,
          message: msg,
        });
        errors.push({
          row: rowNum,
          hsCode,
          message: msg,
        });
        continue;
      }

      try {
        const d: Record<string, string | undefined> = {
          ...(item.data as Record<string, string | undefined> | undefined),
          hsCode,
        };
        const descriptionVi = d.descriptionVi?.trim() || `Mã HS ${hsCode}`;
        const descriptionEn = d.descriptionEn?.trim() || null;
        const unit = d.unitVi?.trim() || d.unitEn?.trim() || null;

        await prisma.hsCode.create({
          data: {
            countryCode,
            hsCode,
            descriptionVi,
            descriptionEn,
            unit,
            templateData: d,
          } as never,
        });

        seenInBatchSet.add(hsCode);
        existingSet.add(hsCode);
        successCount++;
      } catch (rowErr) {
        errors.push({
          row: rowNum,
          hsCode,
          message: rowErr instanceof Error ? rowErr.message : 'Lỗi ghi dòng dữ liệu',
        });
      }
    }

    if (successCount > 0) {
      try {
        await prisma.auditLog.create({
          data: {
            action: 'IMPORT_HS_CODES',
            category: 'CHINH_SUA',
            actorEmail: actor.email,
            actorRole: actor.role,
            target: `${countryCode} (${successCount} mã HS)`,
            summary: `Import hàng loạt ${successCount}/${parsed.rows.length} mã HS cho thị trường ${countryCode}`,
            changes: JSON.stringify({
              countryCode,
              processedRows: parsed.rows.length,
              successCount,
              failedCount: errors.length,
            }),
          },
        });
      } catch {
        // Không làm gián đoạn luồng import nếu ghi log phụ gặp lỗi
      }
    }

    return NextResponse.json({
      ok: true,
      totalCols: parsed.totalCols,
      processedRows: parsed.rows.length,
      successCount,
      failedCount: errors.length,
      duplicateRows,
      errors: errors.slice(0, 50),
    });
  } catch (err) {
    console.error('[admin/hs-codes/import][POST] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi xử lý file import.' },
      { status: 500 }
    );
  }
}