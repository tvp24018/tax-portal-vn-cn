'use client';

import React, { useEffect, useState, useCallback } from 'react';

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
  country: {
    code: string;
    nameVi: string;
    nameEn: string;
    currency: string;
  };
  taxRates: TaxRateItem[];
}

interface QuotaInfo {
  total: number;
  used: number;
  remaining: number;
  isGuest: boolean;
}

function formatRate(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === '') return '—';
  return `${val}%`;
}

export default function TaxLookupWorkspace() {
  const [country, setCountry] = useState<'VN' | 'CN'>('VN');
  const [direction, setDirection] = useState<'IMPORT' | 'EXPORT'>('IMPORT');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<HsCodeResult[]>([]);
  const [quota, setQuota] = useState<QuotaInfo>({
    total: 10,
    used: 0,
    remaining: 10,
    isGuest: true,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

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

        if (json.quota) {
          setQuota(json.quota);
        }

        if (!res.ok) {
          setErrorMsg(json.error || 'Không thể tra cứu dữ liệu.');
          setResults([]);
          return;
        }

        setResults(json.data || []);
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
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 font-bold text-white">
              VN-CN
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                Global Tax & HS Lookup SaaS
              </h1>
              <p className="text-xs text-slate-500">
                Chuyên tuyến thương mại Việt Nam ↔ Trung Quốc (Freemium Preview)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <a
              href="/account"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Tài khoản
            </a>
            <a
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Đăng nhập
            </a>
            <a
              href="/admin"
              className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
            >
              Admin CMS
            </a>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Hero & Quota bar */}
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:flex-row md:items-center">
          <div>
            <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              Gói Freemium · Ưu tiên kiến trúc & CMS
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Tra cứu mã HS & Biểu thuế Xuất Nhập Khẩu
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Tìm kiếm nhanh theo mã HS hoặc tên hàng hóa giữa Việt Nam và Trung Quốc.
            </p>
          </div>

          <div className="min-w-[230px] rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>HẠN MỨC TRA CỨU</span>
              <span>{quota.isGuest ? 'Khách (Free)' : 'Tài khoản'}</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900">
                {quota.remaining}
                <span className="text-sm font-normal text-slate-500">/{quota.total} lượt</span>
              </span>
              <span className="text-xs text-slate-500">Đã dùng: {quota.used}</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{
                  width: `${Math.min(100, (quota.remaining / Math.max(1, quota.total)) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Search form */}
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
                placeholder="Ví dụ: 09012110, cà phê, sầu riêng..."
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

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Gợi ý nhanh:</span>
            {[
              { label: '09012110 (Cà phê)', q: '09012110', c: 'VN' as const },
              { label: '08106000 (Sầu riêng)', q: '08106000', c: 'VN' as const },
              { label: 'Tất cả mã VN', q: '', c: 'VN' as const },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setCountry(chip.c);
                  setQuery(chip.q);
                  runLookup({ country: chip.c, q: chip.q });
                }}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700 hover:bg-slate-200"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </form>

        {/* Error / Quota Alert */}
        {errorMsg && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Thông báo hạn mức / tra cứu</p>
            <p className="mt-1">{errorMsg}</p>
          </div>
        )}

        {/* Results */}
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
              Chưa có mã HS phù hợp với từ khóa hiện tại. Bạn có thể thử xóa bộ lọc tìm kiếm hoặc
              thêm dữ liệu ở trang Admin CMS (Chặng C).
            </div>
          )}

          {results.map((item) => {
            const rate = item.taxRates[0];
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-100 px-2.5 py-1 font-mono text-sm font-bold text-emerald-800">
                        {item.hsCode}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {item.country.nameVi} ({item.country.code}) · ĐVT: {item.unit || '—'}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-900">
                      {item.descriptionVi}
                    </h3>
                    {item.descriptionEn && (
                      <p className="text-xs text-slate-500">{item.descriptionEn}</p>
                    )}
                  </div>
                </div>

                {rate ? (
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">Thuế XK</div>
                        <div className="mt-0.5 text-base font-bold text-slate-900">
                          {formatRate(rate.exportRate)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">Thuế MFN</div>
                        <div className="mt-0.5 text-base font-bold text-slate-900">
                          {formatRate(rate.mfnRate)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">VAT</div>
                        <div className="mt-0.5 text-base font-bold text-slate-900">
                          {formatRate(rate.vatRate)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">Thuế đặc thù</div>
                        <div className="mt-0.5 text-base font-bold text-slate-900">
                          {formatRate(rate.specialTax)}
                        </div>
                      </div>
                    </div>

                    {rate.ftaRates && Object.keys(rate.ftaRates).length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                        <div className="mb-1.5 text-xs font-semibold text-slate-700">
                          Biểu thuế ưu đãi đặc biệt (FTA)
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {Object.entries(rate.ftaRates).map(([ftaKey, ftaVal]) => (
                            <span
                              key={ftaKey}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                            >
                              {ftaKey}: <strong>{formatRate(ftaVal)}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(rate.policyNote || rate.legalBasis) && (
                      <div className="text-xs text-slate-600">
                        {rate.policyNote && (
                          <p>
                            <strong>Chính sách / Lưu ý:</strong> {rate.policyNote}
                          </p>
                        )}
                        {rate.legalBasis && (
                          <p className="mt-0.5 text-slate-500">
                            <strong>Căn cứ pháp lý:</strong> {rate.legalBasis}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">
                    Chưa có cấu hình thuế suất cho chiều {direction}.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}