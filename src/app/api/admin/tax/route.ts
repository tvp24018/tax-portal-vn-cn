import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Direction, Role } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }
    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN_L1) {
      return NextResponse.json({ error: 'Không có quyền truy cập CMS.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const countryCode = (searchParams.get('country') || '').toUpperCase();
    const q = (searchParams.get('q') || '').trim();

    const items = await prisma.hsCode.findMany({
      where: {
        ...(countryCode && ['VN', 'CN'].includes(countryCode) ? { countryCode } : {}),
        ...(q
          ? {
              OR: [
                { hsCode: { contains: q, mode: 'insensitive' } },
                { descriptionVi: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        country: true,
        taxRates: {
          orderBy: { effectiveAt: 'desc' },
        },
      },
      take: 30,
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json({ items });
  } catch (err) {
    console.error('GET /api/admin/tax error:', err);
    return NextResponse.json({ error: 'Lỗi tải danh sách biểu thuế.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }
    if (currentUser.role !== Role.SUPER_ADMIN) {
      return NextResponse.json(
        { error: 'Chỉ SUPER_ADMIN mới được chỉnh sửa hoặc import dữ liệu biểu thuế.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rows = Array.isArray(body.rows) ? body.rows : [body];

    let processedCount = 0;

    for (const row of rows) {
      const countryCode = String(row.countryCode || 'VN').toUpperCase();
      const hsCode = String(row.hsCode || '').trim();
      const descriptionVi = String(row.descriptionVi || '').trim();

      if (!['VN', 'CN'].includes(countryCode) || !hsCode || !descriptionVi) {
        continue;
      }

      await prisma.country.upsert({
        where: { code: countryCode },
        update: {},
        create: {
          code: countryCode,
          nameVi: countryCode === 'VN' ? 'Việt Nam' : 'Trung Quốc',
          nameEn: countryCode === 'VN' ? 'Vietnam' : 'China',
          currency: countryCode === 'VN' ? 'VND' : 'CNY',
          isActive: true,
        },
      });

      const hsRecord = await prisma.hsCode.upsert({
        where: {
          countryCode_hsCode: { countryCode, hsCode },
        },
        update: {
          descriptionVi,
          descriptionEn: row.descriptionEn ? String(row.descriptionEn).trim() : null,
          unit: row.unit ? String(row.unit).trim() : null,
        },
        create: {
          countryCode,
          hsCode,
          descriptionVi,
          descriptionEn: row.descriptionEn ? String(row.descriptionEn).trim() : null,
          unit: row.unit ? String(row.unit).trim() : null,
        },
      });

      const direction: Direction =
        String(row.direction || 'IMPORT').toUpperCase() === 'EXPORT'
          ? Direction.EXPORT
          : Direction.IMPORT;

      let parsedFta: Record<string, unknown> | null = null;
      if (row.ftaRates && typeof row.ftaRates === 'object') {
        parsedFta = row.ftaRates as Record<string, unknown>;
      } else if (typeof row.ftaRates === 'string' && row.ftaRates.trim()) {
        try {
          parsedFta = JSON.parse(row.ftaRates);
        } catch {
          parsedFta = { raw: row.ftaRates.trim() };
        }
      }

      const toNumOrNull = (val: unknown) => {
        if (val === null || val === undefined || val === '') return null;
        const n = Number(val);
        return Number.isFinite(n) ? n : null;
      };

      const existingRate = await prisma.taxRate.findFirst({
        where: { hsCodeId: hsRecord.id, direction },
      });

      const ratePayload = {
        exportRate: toNumOrNull(row.exportRate),
        mfnRate: toNumOrNull(row.mfnRate),
        ftaRates: parsedFta ? (parsedFta as object) : undefined,
        vatRate: toNumOrNull(row.vatRate),
        specialTax: toNumOrNull(row.specialTax),
        policyNote: row.policyNote ? String(row.policyNote).trim() : null,
        legalBasis: row.legalBasis ? String(row.legalBasis).trim() : null,
        effectiveAt: row.effectiveAt ? new Date(row.effectiveAt) : new Date('2026-01-01'),
      };

      if (existingRate) {
        await prisma.taxRate.update({
          where: { id: existingRate.id },
          data: ratePayload,
        });
      } else {
        await prisma.taxRate.create({
          data: {
            hsCodeId: hsRecord.id,
            direction,
            ...ratePayload,
          },
        });
      }

      processedCount += 1;
    }

    return NextResponse.json({ ok: true, processedCount });
  } catch (err) {
    console.error('POST /api/admin/tax error:', err);
    return NextResponse.json({ error: 'Lỗi lưu biểu thuế.' }, { status: 500 });
  }
}