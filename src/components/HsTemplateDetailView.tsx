'use client';

import React, { useMemo } from 'react';

export interface HsTemplateDetailProps {
  hsCode: string;
  countryCode?: string;
  descriptionVi?: string | null;
  descriptionEn?: string | null;
  unit?: string | null;
  templateData?: Record<string, string | number | null | undefined> | null;
}

interface FtaSpec {
  code: string;
  rateKey: string;
  docKey: string;
  effKey: string;
}

const FTA_SPECS: FtaSpec[] = [
  { code: 'ACFTA', rateKey: 'fta_ACFTA', docKey: 'ftaDoc_ACFTA', effKey: 'ftaEff_ACFTA' },
  { code: 'ATIGA', rateKey: 'fta_ATIGA', docKey: 'ftaDoc_ATIGA', effKey: 'ftaEff_ATIGA' },
  { code: 'AJCEP', rateKey: 'fta_AJCEP', docKey: 'ftaDoc_AJCEP', effKey: 'ftaEff_AJCEP' },
  { code: 'VJEPA', rateKey: 'fta_VJEPA', docKey: 'ftaDoc_VJEPA', effKey: 'ftaEff_VJEPA' },
  { code: 'AKFTA', rateKey: 'fta_AKFTA', docKey: 'ftaDoc_AKFTA', effKey: 'ftaEff_AKFTA' },
  { code: 'VKFTA', rateKey: 'fta_VKFTA', docKey: 'ftaDoc_VKFTA', effKey: 'ftaEff_VKFTA' },
  { code: 'AIFTA', rateKey: 'fta_AIFTA', docKey: 'ftaDoc_AIFTA', effKey: 'ftaEff_AIFTA' },
  { code: 'VIFTA', rateKey: 'fta_VIFTA', docKey: 'ftaDoc_VIFTA', effKey: 'ftaEff_VIFTA' },
  { code: 'CPTPP', rateKey: 'fta_CPTPP', docKey: 'ftaDoc_CPTPP', effKey: 'ftaEff_CPTPP' },
  { code: 'EVFTA', rateKey: 'fta_EVFTA', docKey: 'ftaDoc_EVFTA', effKey: 'ftaEff_EVFTA' },
  { code: 'UKVFTA', rateKey: 'fta_UKVFTA', docKey: 'ftaDoc_UKVFTA', effKey: 'ftaEff_UKVFTA' },
  { code: 'RCEP', rateKey: 'fta_RCEPT_A', docKey: 'ftaDoc_RCEPT', effKey: 'ftaEff_RCEPT' },
  { code: 'AANZFTA', rateKey: 'fta_AANZFTA', docKey: 'ftaDoc_AANZFTA', effKey: 'ftaEff_AANZFTA' },
  { code: 'VN-EAEU', rateKey: 'fta_VN_EAEU', docKey: 'ftaDoc_VN_EAEU', effKey: 'ftaEff_VN_EAEU' },
  { code: 'VN-LAO', rateKey: 'fta_VN_LAO', docKey: 'ftaDoc_VN_LAO', effKey: 'ftaEff_VN_LAO' },
  { code: 'AHKFTA', rateKey: 'fta_AHKFTA', docKey: 'ftaDoc_AHKFTA', effKey: 'ftaEff_AHKFTA' },
  { code: 'VCFTA', rateKey: 'fta_VCFTA', docKey: 'ftaDoc_VCFTA', effKey: 'ftaEff_VCFTA' },
];

function cleanStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function formatPercent(val: string): string {
  if (!val) return '—';
  return val.endsWith('%') ? val : `${val}%`;
}

function getHsLevelTitle(digits: string): string {
  const len = digits.length;
  if (len <= 4) return `HS code 4 số (${digits})`;
  if (len <= 6) return `HS code 6 số (${digits})`;
  if (len <= 8) return `HS code 8 số (${digits})`;
  return `HS code ${len} số (${digits})`;
}

export default function HsTemplateDetailView({
  hsCode,
  countryCode = 'VN',
  descriptionVi,
  descriptionEn,
  unit,
  templateData,
}: HsTemplateDetailProps) {
  const tpl = useMemo(() => {
    const map: Record<string, string> = {};
    if (templateData && typeof templateData === 'object') {
      for (const [k, v] of Object.entries(templateData)) {
        const s = cleanStr(v);
        if (s !== '') map[k] = s;
      }
    }
    return map;
  }, [templateData]);

  const digits = useMemo(() => cleanStr(hsCode).replace(/\D+/g, ''), [hsCode]);
  const hsLevelHeading = useMemo(() => getHsLevelTitle(digits || cleanStr(hsCode)), [digits, hsCode]);

  const hs4Code = tpl.hs4 || (digits.length >= 4 ? digits.slice(0, 4) : digits);
  const hs6Code =
    digits.length >= 6 ? digits.slice(0, 6) : tpl.hsRemainder ? cleanStr(tpl.hsRemainder).slice(0, 6) : '';
  const hs8Code = digits.length >= 8 ? digits.slice(0, 8) : '';

  const desc4Vi = tpl.desc4Vi || '';
  const desc4En = tpl.desc4En || '';
  const remainderCode = tpl.hsRemainder || '';
  const remainderDescVi = tpl.descRemainderVi || '';
  const remainderDescEn = tpl.descRemainderEn || '';

  const finalDescVi = tpl.descriptionVi || descriptionVi || '—';
  const finalDescEn = tpl.descriptionEn || descriptionEn || '—';
  const finalUnitVi = tpl.unitVi || unit || '—';
  const finalUnitEn = tpl.unitEn || '—';

  const sectionTitle = tpl.section || 'Chưa cập nhật tên Phần';
  const sectionNote = tpl.sectionNote || 'Không có chú giải Phần cho mục này.';
  const chapterTitle = tpl.chapter || 'Chưa cập nhật tên Chương';
  const chapterNote = tpl.chapterNote || 'Không có chú giải Chương cho mục này.';

  const ftaRows = useMemo(() => {
    return FTA_SPECS.map((spec) => {
      const rawRate = tpl[spec.rateKey] || '';
      const doc = tpl[spec.docKey] || '—';
      const eff = tpl[spec.effKey] || '—';
      const hasAnyInfo = Boolean(rawRate || tpl[spec.docKey] || tpl[spec.effKey]);
      return {
        code: spec.code,
        rateDisplay: rawRate ? formatPercent(rawRate) : '—',
        doc,
        eff,
        hasAnyInfo,
      };
    }).filter((row) => row.hasAnyInfo);
  }, [tpl]);

  return (
    <div className="bg-slate-50/70 border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-6 text-slate-800">
      {/* 1. Tiêu đề động theo số của HS code (4 số, 6 số, 8 số...) */}
      <div className="bg-white border border-blue-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-blue-950 text-white font-mono text-xs font-bold">
              {countryCode}
            </span>
            <h4 className="text-base sm:text-lg font-extrabold text-blue-950">
              Chi tiết {hsLevelHeading}
            </h4>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
            Mã đầy đủ: {hsCode}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 text-sm">
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Tên hàng hóa (Tiếng Việt)
            </div>
            <div className="mt-1 font-semibold text-slate-900">{finalDescVi}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Tên hàng hóa (Tiếng Anh)
            </div>
            <div className="mt-1 font-medium text-slate-700">{finalDescEn}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Đơn vị tính (Tiếng Việt)
            </div>
            <div className="mt-1 font-mono font-semibold text-emerald-700">{finalUnitVi}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Đơn vị tính (Tiếng Anh)
            </div>
            <div className="mt-1 font-mono font-medium text-slate-700">{finalUnitEn}</div>
          </div>
        </div>

        {/* Phân cấp nhóm 4 số / 6 số / 8 số */}
        {(hs4Code || hs6Code || hs8Code || desc4Vi || remainderDescVi) && (
          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="font-bold text-blue-950">
                Nhóm HS 4 số: <span className="font-mono">{hs4Code || '—'}</span>
              </div>
              <div className="mt-1 text-slate-700">{desc4Vi || '—'}</div>
              {desc4En && <div className="mt-0.5 text-slate-500 italic">{desc4En}</div>}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="font-bold text-blue-950">
                Phân nhóm HS 6 số: <span className="font-mono">{hs6Code || '—'}</span>
              </div>
              <div className="mt-1 text-slate-700">
                {remainderCode ? `Mã phân tách: ${remainderCode}` : 'Theo biểu thuế chi tiết'}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="font-bold text-blue-950">
                Mã HS 8 số: <span className="font-mono">{hs8Code || hsCode}</span>
              </div>
              <div className="mt-1 text-slate-700">
                {remainderDescVi || '—'}
                {remainderDescEn ? ` (${remainderDescEn})` : ''}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Chú giải Phần trước — Chú giải Chương sau */}
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900">
            <span>Chú giải Phần</span>
          </div>
          <div className="mt-1.5 text-sm font-bold text-slate-900">{sectionTitle}</div>
          <div className="mt-2 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-blue-50/40 border border-blue-100 rounded-xl p-3.5">
            {sectionNote}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
            <span>Chú giải Chương</span>
          </div>
          <div className="mt-1.5 text-sm font-bold text-slate-900">{chapterTitle}</div>
          <div className="mt-2 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-emerald-50/40 border border-emerald-100 rounded-xl p-3.5">
            {chapterNote}
          </div>
        </div>
      </div>

      {/* 3. Thuế cơ bản & Chính sách mặt hàng */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        <h5 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
          Thuế cơ bản, văn bản &amp; ngày hiệu lực
        </h5>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="font-bold text-slate-500 uppercase">Thuế NK ưu đãi (MFN)</div>
            <div className="mt-1 text-lg font-extrabold font-mono text-blue-900">
              {formatPercent(tpl.nkMfnRate || '')}
            </div>
            <div className="mt-1 text-slate-600">
              Công văn: <strong className="text-slate-900">{tpl.nkMfnDoc || '—'}</strong>
            </div>
            <div className="text-slate-600">
              Ngày hiệu lực: <strong className="text-slate-900">{tpl.nkMfnEffective || '—'}</strong>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <div className="font-bold text-slate-500 uppercase">Thuế NK thông thường</div>
            <div className="mt-1 text-lg font-extrabold font-mono text-rose-700">
              {formatPercent(tpl.nkTtRate || '')}
            </div>
            <div className="mt-1 text-slate-600">
              Công văn: <strong className="text-slate-900">{tpl.nkTtDoc || '—'}</strong>
            </div>
            <div className="text-slate-600">
              Ngày hiệu lực: <strong className="text-slate-900">{tpl.nkTtEffective || '—'}</strong>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <div className="font-bold text-slate-500 uppercase">Thuế giá trị gia tăng (VAT)</div>
            <div className="mt-1 text-lg font-extrabold font-mono text-emerald-700">
              {tpl.vatRate || '—'}
            </div>
            <div className="mt-1 text-slate-600">
              Công văn: <strong className="text-slate-900">{tpl.vatDoc || '—'}</strong>
            </div>
            <div className="text-slate-600">
              Ngày hiệu lực: <strong className="text-slate-900">{tpl.vatEffective || '—'}</strong>
            </div>
          </div>
        </div>

        {tpl.hsPolicy && (
          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 text-xs text-slate-800">
            <span className="font-bold text-amber-950">Chính sách mặt hàng: </span>
            <span>{tpl.hsPolicy}</span>
          </div>
        )}
      </div>

      {/* 4. Bảng hiệp định FTA: viết hoa tên FTA + mức thuế + công văn + ngày hiệu lực */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <h5 className="text-sm font-bold text-slate-900">
            Biểu thuế ưu đãi đặc biệt FTA — Công văn, ngày hiệu lực &amp; mức thuế áp dụng
          </h5>
          <span className="text-xs font-mono font-bold text-blue-900 bg-blue-50 px-2.5 py-0.5 rounded-lg">
            {ftaRows.length} hiệp định
          </span>
        </div>

        {ftaRows.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Không có dữ liệu công văn hoặc thuế suất FTA cho mã HS này.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase">
                  <th className="py-2.5 px-3">Hiệp định FTA</th>
                  <th className="py-2.5 px-3 text-center">Mức thuế áp dụng</th>
                  <th className="py-2.5 px-3">Công văn áp dụng</th>
                  <th className="py-2.5 px-3">Ngày hiệu lực</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ftaRows.map((row) => (
                  <tr key={row.code} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-mono font-extrabold text-blue-950 uppercase">
                      {row.code}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                      {row.rateDisplay}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-800 uppercase">{row.doc}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{row.eff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}