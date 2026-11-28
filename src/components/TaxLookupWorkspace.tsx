'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { HS_TEMPLATE_COLUMNS } from '@/lib/hs-template';

interface TaxRateItem {
  id: string;
  direction: 'EXPORT' | 'IMPORT';
  exportRate: string | number | null;
  mfnRate: string | number | null;
  ftaRates: Record<string, string | number> | null;
  vatRate: string | number | null;
  specialTax: string | number | null;
  policyNote: string | null;
  legalBasis: string | null;
  effectiveAt: string | null;
}

interface HsCodeResult {
  id: string;
  countryCode: string;
  hsCode: string;
  descriptionVi: string;
  descriptionEn: string | null;
  unit: string | null;
  templateData?: Record<string, string> | null;
  country: {
    code: string;
    nameVi: string;
    nameEn: string;
    currency: string;
  };
  taxRates: TaxRateItem[];
}

function formatRate(val: string | number | null | undefined): string {
  if (val === null || val === undefined || String(val).trim() === '') return '—';
  const s = String(val).trim();
  return s.endsWith('%') ? s : `${s}%`;
}

export default function TaxLookupWorkspace() {
  const [country, setCountry] = useState<'VN' | 'CN'>('VN');
  const [direction, setDirection] = useState<'IMPORT' | 'EXPORT'>('IMPORT');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<HsCodeResult[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const runLookup = useCallback(
    async (opts?: { country?: 'VN' | 'CN'; direction?: 'IMPORT' | 'EXPORT'; q?: string }) => {
      const targetCountry = opts?.country ?? country;
      const targetDirection = opts?.direction ?? direction;
      const targetQuery = opts?.q ?? query;

      setLoading(true);
      setErrorMsg(null);

      try {
        const params = new URLSearchParams({
          country: targetCountry,
          direction: targetDirection,
          q: targetQuery,
        });
        const res = await fetch(`/api/lookup?${params.toString()}`, {
          cache: 'no-store',
        });
        const json = await res.json();

        if (!res.ok) {
          setErrorMsg(json.error || 'Không thể tra cứu dữ liệu.');
          setResults([]);
          return;
        }

        const dataList: HsCodeResult[] = json.data || [];
        setResults(dataList);

        // Nếu tra đúng mã HS Code (khớp chính xác), tự mở rộng bảng chi tiết template
        const normalizedQ = targetQuery.trim().toLowerCase();
        if (normalizedQ) {
          const exactMatch = dataList.find(
            (d) => d.hsCode.trim().toLowerCase() === normalizedQ
          );
          if (exactMatch) {
            setExpandedId(exactMatch.id);
          }
        }
      } catch {
        setErrorMsg('Lỗi kết nối tới máy chủ tra cứu.');
      } finally {
        setLoading(false);
      }
    },
    [country, direction, query]
  );

  useEffect(() => {
    runLookup({ country: 'VN', direction: 'IMPORT', q: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 font-bold text-white">
              VN-CN
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                Global HS Code Lookup Channel
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <a
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Đăng nhập
            </a>
            <a
              href="/register"
              className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
            >
              Đăng ký
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            Cổng tra cứu biểu thuế &amp; mã HS
          </span>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Tra cứu mã HS &amp; Biểu thuế Xuất Nhập Khẩu
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tìm kiếm nhanh theo mã HS hoặc tên hàng hóa giữa Việt Nam và Trung Quốc.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Thị trường biểu thuế
              </label>
              <select
                value={country}
                onChange={(e) => {
                  const val = e.target.value as 'VN' | 'CN';
                  setCountry(val);
                  runLookup({ country: val });
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="VN">Việt Nam (VN)</option>
                <option value="CN">Trung Quốc (CN)</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Chiều giao dịch
              </label>
              <select
                value={direction}
                onChange={(e) => {
                  const val = e.target.value as 'IMPORT' | 'EXPORT';
                  setDirection(val);
                  runLookup({ direction: val });
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="IMPORT">Nhập khẩu (IMPORT)</option>
                <option value="EXPORT">Xuất khẩu (EXPORT)</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Mã HS hoặc tên sản phẩm
              </label>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ví dụ: 01012100, 09012110, cà phê..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {loading ? 'Đang tìm...' : 'Tra cứu'}
              </button>
            </div>
          </div>
        </form>

        {errorMsg && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Thông báo tra cứu</p>
            <p className="mt-1">{errorMsg}</p>
          </div>
        )}

        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Kết quả cho <strong>{country}</strong> ·{' '}
              <strong>{direction === 'IMPORT' ? 'Nhập khẩu' : 'Xuất khẩu'}</strong>
            </span>
            <span>{results.length} mã HS</span>
          </div>

          {!loading && results.length === 0 && !errorMsg && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Chưa có mã HS phù hợp với từ khóa hiện tại.
            </div>
          )}

          {results.map((item) => {
            const rate = item.taxRates[0];
            const tpl = item.templateData || {};
            const isExpanded = expandedId === item.id;

            const nonEmptyTemplateCols = HS_TEMPLATE_COLUMNS.filter(
              (col) => String(tpl[col.key] ?? '').trim() !== ''
            );

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-emerald-100 px-2.5 py-1 font-mono text-sm font-bold text-emerald-800">
                        {item.hsCode}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {item.country.nameVi} ({item.country.code}) · ĐVT:{' '}
                        {tpl.unitVi || item.unit || '—'}
                        {tpl.unitEn ? ` (${tpl.unitEn})` : ''}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-900">
                      {tpl.descriptionVi || item.descriptionVi}
                    </h3>
                    {(tpl.descriptionEn || item.descriptionEn) && (
                      <p className="text-xs text-slate-500">
                        {tpl.descriptionEn || item.descriptionEn}
                      </p>
                    )}
                  </div>

                  {nonEmptyTemplateCols.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {isExpanded
                        ? 'Thu gọn chi tiết template'
                        : `Xem chi tiết template (${nonEmptyTemplateCols.length} trường)`}
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">NK TT / Thuế XK</div>
                      <div className="mt-0.5 text-base font-bold text-slate-900">
                        {direction === 'IMPORT'
                          ? formatRate(tpl.nkTtRate ?? rate?.mfnRate)
                          : formatRate(tpl.exportRate ?? rate?.exportRate)}
                      </div>
                      {(tpl.nkTtDoc || tpl.exportDoc) && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          VB: {tpl.nkTtDoc || tpl.exportDoc}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">NK ưu đãi</div>
                      <div className="mt-0.5 text-base font-bold text-slate-900">
                        {formatRate(tpl.nkMfnRate ?? rate?.mfnRate)}
                      </div>
                      {tpl.nkMfnDoc && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          VB: {tpl.nkMfnDoc} {tpl.nkMfnEffective ? `(${tpl.nkMfnEffective})` : ''}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">VAT</div>
                      <div className="mt-0.5 text-base font-bold text-slate-900">
                        {formatRate(tpl.vatRate ?? rate?.vatRate)}
                      </div>
                      {(tpl.vatDoc || tpl.vatReduction) && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          {tpl.vatDoc ? `VB: ${tpl.vatDoc}` : ''}{' '}
                          {tpl.vatReduction ? `· Giảm: ${tpl.vatReduction}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">TTĐB / Thuế đặc thù</div>
                      <div className="mt-0.5 text-base font-bold text-slate-900">
                        {formatRate(tpl.specialTaxRate ?? rate?.specialTax)}
                      </div>
                      {tpl.specialTaxDoc && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          VB: {tpl.specialTaxDoc}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Chính sách mặt hàng theo mã HS */}
                  {(tpl.hsPolicy || rate?.policyNote) && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-slate-800">
                      <strong className="text-amber-900">Chính sách mặt hàng theo mã HS: </strong>
                      {tpl.hsPolicy || rate?.policyNote}
                    </div>
                  )}

                  {/* Chi tiết đầy đủ các cột theo file template 107 cột */}
                  {isExpanded && nonEmptyTemplateCols.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/40">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-100 text-slate-700">
                          <tr>
                            <th className="px-3 py-2 font-semibold w-20">Cột (Dòng 1)</th>
                            <th className="px-3 py-2 font-semibold w-56">Tiêu đề (Dòng 2)</th>
                            <th className="px-3 py-2 font-semibold">Nội dung</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {nonEmptyTemplateCols.map((col) => (
                            <tr key={col.colIndex}>
                              <td className="px-3 py-2 font-mono text-slate-500">{col.colIndex}</td>
                              <td className="px-3 py-2 font-medium text-slate-700">{col.header}</td>
                              <td className="px-3 py-2 whitespace-pre-wrap text-slate-900">
                                {tpl[col.key]}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}