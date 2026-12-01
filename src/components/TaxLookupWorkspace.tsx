'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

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

interface FtaRowItem {
  agreement: string;
  partner: string;
  coForm: string;
  rate2026: string;
  decree: string;
  originRule: string;
  region: 'CHINA' | 'ASEAN' | 'ASIA' | 'EU_UK' | 'CPTPP' | 'OTHER';
}

const FTA_META_LIST: Array<{
  key: string;
  agreement: string;
  partner: string;
  coForm: string;
  decree: string;
  originRule: string;
  region: FtaRowItem['region'];
}> = [
  {
    key: 'fta_ACFTA',
    agreement: 'ACFTA',
    partner: 'ASEAN - Trung Quốc',
    coForm: 'Form E',
    decree: 'Nghị định ưu đãi ACFTA',
    originRule: 'RVC 40% / CTC',
    region: 'CHINA',
  },
  {
    key: 'fta_RCEPT_A',
    agreement: 'RCEP (Nhóm A)',
    partner: 'ASEAN - Trung Quốc - Nhật - Hàn...',
    coForm: 'Form RCEP',
    decree: 'Nghị định ưu đãi RCEP',
    originRule: 'RVC 40% / CTH',
    region: 'CHINA',
  },
  {
    key: 'fta_ATIGA',
    agreement: 'ATIGA',
    partner: 'Nội khối ASEAN',
    coForm: 'Form D',
    decree: 'Nghị định ưu đãi ATIGA',
    originRule: 'RVC 40% / WO / CTH',
    region: 'ASEAN',
  },
  {
    key: 'fta_AJCEP',
    agreement: 'AJCEP',
    partner: 'ASEAN - Nhật Bản',
    coForm: 'Form AJ',
    decree: 'Nghị định ưu đãi AJCEP',
    originRule: 'RVC 40% / CTC',
    region: 'ASIA',
  },
  {
    key: 'fta_VJEPA',
    agreement: 'VJEPA',
    partner: 'Việt Nam - Nhật Bản',
    coForm: 'Form VJ',
    decree: 'Nghị định ưu đãi VJEPA',
    originRule: 'RVC 40% / CTC',
    region: 'ASIA',
  },
  {
    key: 'fta_AKFTA',
    agreement: 'AKFTA',
    partner: 'ASEAN - Hàn Quốc',
    coForm: 'Form AK',
    decree: 'Nghị định ưu đãi AKFTA',
    originRule: 'RVC 40% / CTH',
    region: 'ASIA',
  },
  {
    key: 'fta_VKFTA',
    agreement: 'VKFTA',
    partner: 'Việt Nam - Hàn Quốc',
    coForm: 'Form VK',
    decree: 'Nghị định ưu đãi VKFTA',
    originRule: 'RVC 40% / CTH',
    region: 'ASIA',
  },
  {
    key: 'fta_AIFTA',
    agreement: 'AIFTA',
    partner: 'ASEAN - Ấn Độ',
    coForm: 'Form AI',
    decree: 'Nghị định ưu đãi AIFTA',
    originRule: 'RVC 35% + CTSH',
    region: 'ASIA',
  },
  {
    key: 'fta_CPTPP',
    agreement: 'CPTPP',
    partner: 'Khối CPTPP',
    coForm: 'C/O CPTPP / Tự chứng nhận',
    decree: 'Nghị định ưu đãi CPTPP',
    originRule: 'PSR / RVC / CTC',
    region: 'CPTPP',
  },
  {
    key: 'fta_EVFTA',
    agreement: 'EVFTA',
    partner: 'Việt Nam - Liên minh Châu Âu (EU)',
    coForm: 'EUR.1 / Tự chứng nhận',
    decree: 'Nghị định ưu đãi EVFTA',
    originRule: 'WO / PSR / RVC',
    region: 'EU_UK',
  },
  {
    key: 'fta_UKVFTA',
    agreement: 'UKVFTA',
    partner: 'Việt Nam - Vương quốc Anh',
    coForm: 'EUR.1 / Tự chứng nhận',
    decree: 'Nghị định ưu đãi UKVFTA',
    originRule: 'WO / PSR / RVC',
    region: 'EU_UK',
  },
];

function formatRate(val: string | number | null | undefined): string {
  if (val === null || val === undefined || String(val).trim() === '') return '—';
  const s = String(val).trim();
  return s.endsWith('%') ? s : `${s}%`;
}

function formatDottedHs(raw: string): {
  prefix: string;
  middle: string;
  suffix: string;
  fullFormatted: string;
} {
  const digits = raw.replace(/\D+/g, '');
  if (digits.length >= 8) {
    const prefix = digits.slice(0, 4);
    const middle = digits.slice(4, 6);
    const suffix = digits.slice(6, 8);
    return {
      prefix,
      middle,
      suffix,
      fullFormatted: `${prefix}.${middle}.${suffix}`,
    };
  }
  if (digits.length >= 6) {
    const prefix = digits.slice(0, 4);
    const middle = digits.slice(4, 6);
    const suffix = digits.slice(6);
    return {
      prefix,
      middle,
      suffix,
      fullFormatted: suffix ? `${prefix}.${middle}.${suffix}` : `${prefix}.${middle}`,
    };
  }
  if (digits.length >= 4) {
    const prefix = digits.slice(0, 4);
    return {
      prefix,
      middle: '',
      suffix: '',
      fullFormatted: prefix,
    };
  }
  return {
    prefix: raw || '0101',
    middle: '30',
    suffix: '90',
    fullFormatted: raw || '0101.30.90',
  };
}

export default function TaxLookupWorkspace() {
  useEffect(() => {
    fetch('/api/analytics/visit', { method: 'POST' }).catch(() => {
      // Bỏ qua lỗi mạng khi ghi nhận thống kê
    });
  }, []);

  const [country, setCountry] = useState<'VN' | 'CN'>('VN');
  const [direction, setDirection] = useState<'IMPORT' | 'EXPORT'>('IMPORT');
  const [query, setQuery] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<HsCodeResult[]>([]);
  const [selectedHsId, setSelectedHsId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [ftaQuery, setFtaQuery] = useState('');
  const [ftaRegion, setFtaRegion] = useState<string>('ALL');

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [legalModal, setLegalModal] = useState<{ title: string; content: string } | null>(null);

  // State gửi phản ánh sai/thiếu thông tin cho Super Admin
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [issueType, setIssueType] = useState<'WRONG_DATA' | 'MISSING_DATA' | 'WRONG_TAX' | 'OTHER'>(
    'WRONG_DATA'
  );
  const [feedbackDesc, setFeedbackDesc] = useState('');
  const [feedbackEmail, setFeedbackEmail] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const notifyToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const runLookup = useCallback(
    async (opts?: {
      country?: 'VN' | 'CN';
      direction?: 'IMPORT' | 'EXPORT';
      q?: string;
    }) => {
      const targetCountry = opts?.country ?? country;
      const targetDirection = opts?.direction ?? direction;
      const targetQuery = (opts?.q ?? query).trim();

      if (!targetQuery) {
        setHasSearched(false);
        setResults([]);
        setSelectedHsId(null);
        setErrorMsg('Vui lòng nhập mã HS hoặc tên sản phẩm cần tra cứu.');
        return;
      }

      setHasSearched(true);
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
          setSelectedHsId(null);
          return;
        }

        const list: HsCodeResult[] = Array.isArray(json.data) ? json.data : [];
        setResults(list);

        if (list.length > 0) {
          const cleanInput = targetQuery.replace(/\D+/g, '');
          const exact =
            list.find(
              (item) =>
                item.hsCode.trim().toLowerCase() === targetQuery.toLowerCase() ||
                (cleanInput && item.hsCode.replace(/\D+/g, '') === cleanInput)
            ) || list[0];
          setSelectedHsId(exact.id);
        } else {
          setSelectedHsId(null);
        }
      } catch {
        setErrorMsg('Lỗi kết nối tới máy chủ tra cứu.');
      } finally {
        setLoading(false);
      }
    },
    [country, direction, query]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup();
  };

  const activeItem: HsCodeResult | null = useMemo(() => {
    if (results.length === 0) return null;
    return results.find((r) => r.id === selectedHsId) || results[0];
  }, [results, selectedHsId]);

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackDesc.trim()) {
      notifyToast('Vui lòng mô tả thông tin bị sai hoặc thiếu.');
      return;
    }

    setSubmittingFeedback(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode: country,
          direction,
          hsCode: activeItem?.hsCode || null,
          queryText: query.trim() || null,
          issueType,
          description: feedbackDesc.trim(),
          contactEmail: feedbackEmail.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notifyToast(json.error || 'Không thể gửi phản ánh.');
        return;
      }

      setFeedbackDesc('');
      setFeedbackEmail('');
      setFeedbackOpen(false);
      notifyToast('Đã gửi phản ánh tới Super Admin!');
    } catch {
      notifyToast('Lỗi kết nối khi gửi phản ánh.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const activeTpl = useMemo(() => {
    if (!activeItem?.templateData || typeof activeItem.templateData !== 'object') {
      return {} as Record<string, string>;
    }
    return activeItem.templateData;
  }, [activeItem]);

  const activeRate = activeItem?.taxRates?.[0];

  const queryDigits = useMemo(() => query.replace(/\D+/g, ''), [query]);
  const activeDigits = useMemo(
    () => (activeItem?.hsCode || queryDigits).replace(/\D+/g, ''),
    [activeItem, queryDigits]
  );

  // 4 số -> Phần + Nhóm 4 số
  // 6 số -> Phần + Chương + Phân nhóm 6 số
  // 8 số trở lên -> toàn bộ thông tin chi tiết & biểu thuế
  const viewLevel: 4 | 6 | 8 = useMemo(() => {
    if (queryDigits.length === 4) return 4;
    if (queryDigits.length === 6) return 6;
    if (queryDigits.length >= 8) return 8;
    if (activeDigits.length <= 4) return 4;
    if (activeDigits.length <= 6) return 6;
    return 8;
  }, [queryDigits, activeDigits]);

  const ftaRows: FtaRowItem[] = useMemo(() => {
    if (!activeItem) return [];
    const fromRatesObj =
      activeRate?.ftaRates && typeof activeRate.ftaRates === 'object'
        ? activeRate.ftaRates
        : {};

    const rows: FtaRowItem[] = [];
    for (const meta of FTA_META_LIST) {
      const rawVal =
        activeTpl[meta.key] ??
        fromRatesObj[meta.agreement] ??
        fromRatesObj[meta.key] ??
        '';
      if (String(rawVal).trim() !== '') {
        rows.push({
          agreement: meta.agreement,
          partner: meta.partner,
          coForm: meta.coForm,
          rate2026: formatRate(String(rawVal)),
          decree: meta.decree,
          originRule: meta.originRule,
          region: meta.region,
        });
      }
    }

    if (rows.length === 0) {
      return FTA_META_LIST.slice(0, 6).map((meta) => ({
        agreement: meta.agreement,
        partner: meta.partner,
        coForm: meta.coForm,
        rate2026: '—',
        decree: meta.decree,
        originRule: meta.originRule,
        region: meta.region,
      }));
    }

    return rows;
  }, [activeItem, activeRate, activeTpl]);

  const filteredFtaRows = useMemo(() => {
    const q = ftaQuery.trim().toLowerCase();
    return ftaRows.filter((row) => {
      if (ftaRegion !== 'ALL' && row.region !== ftaRegion) return false;
      if (!q) return true;
      return (
        row.agreement.toLowerCase().includes(q) ||
        row.partner.toLowerCase().includes(q) ||
        row.coForm.toLowerCase().includes(q) ||
        row.decree.toLowerCase().includes(q)
      );
    });
  }, [ftaRows, ftaQuery, ftaRegion]);

  const hsParts = useMemo(
    () => formatDottedHs(activeItem?.hsCode || query || '01013090'),
    [activeItem, query]
  );

  const chapter2Digits = (activeItem?.hsCode || queryDigits || '01')
    .replace(/\D+/g, '')
    .slice(0, 2) || '01';
  const group4Digits = (activeItem?.hsCode || queryDigits || '0101')
    .replace(/\D+/g, '')
    .slice(0, 4) || '0101';
  const sub6Digits = (activeItem?.hsCode || queryDigits || '010130')
    .replace(/\D+/g, '')
    .slice(0, 6) || '010130';

  const mfnDisplay = formatRate(activeTpl.nkMfnRate ?? activeRate?.mfnRate ?? '5%');
  const normalDisplay = formatRate(activeTpl.nkTtRate ?? '7,5%');
  const vatDisplay = formatRate(activeTpl.vatRate ?? activeRate?.vatRate ?? '5%');
  const exportDisplay = formatRate(activeTpl.exportRate ?? activeRate?.exportRate ?? '0%');
  const specialTaxDisplay =
    String(activeTpl.specialTaxRate ?? activeRate?.specialTax ?? '').trim() || 'Không áp dụng';
  const envTaxDisplay =
    String(activeTpl.envTaxRate ?? '').trim() || 'Không áp dụng';
  const policyText =
    String(activeTpl.hsPolicy ?? activeRate?.policyNote ?? '').trim() ||
    'Kiểm tra quy định kiểm dịch, giấy phép chuyên ngành và chính sách quản lý hiện hành theo mã HS.';

  return (
    <div
      style={{ backgroundColor: '#f3f9f6' }}
      className="min-h-screen text-slate-800 antialiased selection:bg-blue-800 selection:text-white"
    >
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toastMsg}
        </div>
      )}

      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h4 className="text-sm font-bold text-slate-900">{legalModal.title}</h4>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">
              {legalModal.content}
            </p>
          </div>
        </div>
      )}

      {feedbackOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSendFeedback}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Gửi phản ánh thông tin tới Super Admin
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {activeItem
                    ? `Đang đính kèm mã HS: ${activeItem.hsCode} (${country} - ${direction})`
                    : `Thị trường: ${country} | Từ khóa: ${query.trim() || 'Chưa nhập'}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="rounded-lg px-2 py-1 font-semibold text-slate-500 hover:bg-slate-100"
              >
                Đóng
              </button>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Loại phản ánh</label>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as typeof issueType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="WRONG_DATA">Thông tin mô tả / Phần / Chương bị sai</option>
                <option value="MISSING_DATA">Thiếu dữ liệu mã HS / chú giải / văn bản</option>
                <option value="WRONG_TAX">Thuế suất / FTA / chính sách mặt hàng chưa đúng</option>
                <option value="OTHER">Góp ý / lỗi hiển thị khác</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Chi tiết thông tin bị sai hoặc thiếu *
              </label>
              <textarea
                rows={4}
                required
                value={feedbackDesc}
                onChange={(e) => setFeedbackDesc(e.target.value)}
                placeholder="Ví dụ: Mã 85171300 thiếu chú giải Chương hoặc thuế MFN/VAT chưa khớp văn bản mới..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Email liên hệ của bạn (tùy chọn)
              </label>
              <input
                type="email"
                value={feedbackEmail}
                onChange={(e) => setFeedbackEmail(e.target.value)}
                placeholder="nhap-email@congty.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submittingFeedback}
                className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submittingFeedback ? 'Đang gửi...' : 'Gửi phản ánh'}
              </button>
            </div>
          </form>
        </div>
      )}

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
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition"
            >
              Phản ánh sai / thiếu
            </button>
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

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            Cổng tra cứu biểu thuế &amp; mã HS
          </span>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Tra cứu mã HS &amp; Biểu thuế Xuất Nhập Khẩu
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Nhập 4 số để xem Phần &amp; Nhóm, 6 số để xem thêm Chương &amp; Phân nhóm, hoặc 8 số để xem đầy đủ biểu thuế.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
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
                  if (hasSearched && query.trim()) {
                    runLookup({ country: val });
                  }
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
                  if (hasSearched && query.trim()) {
                    runLookup({ direction: val });
                  }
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
                placeholder="Ví dụ: 8517 (4 số), 851713 (6 số), 85171300 (8 số)..."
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
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Thông báo tra cứu</p>
            <p className="mt-1">{errorMsg}</p>
          </div>
        )}

        {!hasSearched ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs space-y-2">
            <h3 className="text-lg font-semibold text-slate-900">
              Chào mừng bạn đến với hệ thống tra cứu mã HS &amp; biểu thuế xuất nhập khẩu
            </h3>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600">
              Chào mừng bạn đã ghé thăm trang. Hệ thống được xây dựng để hỗ trợ bạn tra cứu mã HS và
              biểu thuế xuất nhập khẩu thuận tiện, chính xác. Rất mong trang sẽ đồng hành và mang lại
              nhiều hỗ trợ hữu ích cho công việc của bạn trên chặng đường phía sau.
            </p>
          </section>
        ) : loading ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 shadow-xs">
            Đang tải thông tin mã HS và biểu thuế...
          </section>
        ) : !activeItem ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs space-y-2">
            <h3 className="text-base font-bold text-slate-900">
              Không tìm thấy dữ liệu cho mã HS hoặc từ khóa &ldquo;{query}&rdquo;
            </h3>
            <p className="text-sm text-slate-600">
              Vui lòng kiểm tra lại mã HS hoặc đổi thị trường / chiều giao dịch.
            </p>
          </section>
        ) : (
          <div className="space-y-8">
            {results.length > 1 && viewLevel === 8 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-white p-3 text-xs">
                <span className="font-semibold text-blue-950 mr-1">
                  Tìm thấy {results.length} mã HS phù hợp:
                </span>
                {results.map((r) => {
                  const isSelected = r.id === activeItem.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedHsId(r.id)}
                      className={`rounded-lg px-2.5 py-1 font-mono font-semibold transition ${
                        isSelected
                          ? 'bg-blue-900 text-white'
                          : 'bg-blue-50 text-blue-900 hover:bg-blue-100'
                      }`}
                    >
                      {r.hsCode}
                    </button>
                  );
                })}
              </div>
            )}

            <nav className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500">
              <span>Trang chủ</span>
              <span>/</span>
              <span>Danh mục hàng hóa XNK</span>
              {viewLevel >= 6 && (
                <>
                  <span>/</span>
                  <span>Chương {chapter2Digits}</span>
                </>
              )}
              <span>/</span>
              <span>Nhóm {group4Digits}</span>
              {viewLevel >= 6 && (
                <>
                  <span>/</span>
                  <span>Phân nhóm {sub6Digits}</span>
                </>
              )}
              {viewLevel === 8 && (
                <>
                  <span>/</span>
                  <span className="font-mono font-bold text-emerald-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {activeItem.hsCode}
                  </span>
                </>
              )}
            </nav>

            <section className="bg-white rounded-2xl border border-blue-200 shadow-xs overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-blue-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-blue-50/50">
                <div className="space-y-2">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200">
                      {viewLevel === 4
                        ? `Nhóm HS 4 số (${group4Digits})`
                        : viewLevel === 6
                        ? `Phân nhóm HS 6 số (${sub6Digits})`
                        : `Mã HS (${activeItem.country.nameVi})`}
                    </span>

                    {viewLevel === 8 && (
                      <span className="text-xs text-slate-600">
                        Đơn vị tính chuẩn:{' '}
                        <strong className="text-emerald-700">
                          {activeItem.unit || activeTpl.unitVi || '—'}
                        </strong>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center flex-wrap gap-3">
                    <div className="inline-flex items-center bg-blue-950 text-white rounded-xl px-3.5 py-1.5 font-mono text-2xl sm:text-3xl font-extrabold tracking-wider shadow-xs border border-blue-800">
                      {viewLevel === 4 ? (
                        <span className="text-sky-300">{group4Digits}</span>
                      ) : viewLevel === 6 ? (
                        <>
                          <span className="text-sky-300">{group4Digits}</span>
                          <span className="text-emerald-400">.{sub6Digits.slice(4, 6)}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-sky-300">
                            {hsParts.prefix}.{hsParts.middle}
                          </span>
                          <span className="text-emerald-400">
                            {hsParts.suffix ? `.${hsParts.suffix}` : ''}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const codeToCopy =
                          viewLevel === 4
                            ? group4Digits
                            : viewLevel === 6
                            ? sub6Digits
                            : activeItem.hsCode;
                        navigator.clipboard?.writeText(codeToCopy);
                        notifyToast(`Đã sao chép mã HS ${codeToCopy}!`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-900 text-xs font-semibold transition border border-blue-200"
                    >
                      <span>Sao chép mã</span>
                    </button>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-bold text-blue-950 pt-1">
                    {viewLevel === 4
                      ? activeTpl.desc4Vi || activeTpl.section || `Nhóm hàng ${group4Digits}`
                      : viewLevel === 6
                      ? activeTpl.descRemainderVi ||
                        activeTpl.chapter ||
                        `Phân nhóm hàng ${sub6Digits}`
                      : activeTpl.descriptionVi || activeItem.descriptionVi}{' '}
                    {viewLevel === 8 &&
                      (activeTpl.descriptionEn || activeItem.descriptionEn) && (
                        <span className="text-base font-semibold text-emerald-700">
                          ({activeTpl.descriptionEn || activeItem.descriptionEn})
                        </span>
                      )}
                  </h3>
                </div>

                <div className="bg-white border border-blue-200 rounded-xl p-3.5 text-xs space-y-1.5 shrink-0 lg:w-72">
                  <div className="font-bold text-blue-900 uppercase tracking-wider text-[10px]">
                    Cấu trúc mã số hàng hóa
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Nhóm (4 số đầu):</span>
                    <span className="font-mono font-bold text-blue-900">{group4Digits}</span>
                  </div>
                  {viewLevel >= 6 && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Chương (2 số đầu):</span>
                        <span className="font-mono font-bold text-blue-900">{chapter2Digits}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Phân nhóm 6 số:</span>
                        <span className="font-mono font-bold text-blue-700">{sub6Digits}</span>
                      </div>
                    </>
                  )}
                  {viewLevel === 8 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Mã HS 8 số đầy đủ:</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {hsParts.fullFormatted}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-5 sm:p-6 bg-white space-y-5">
                <div
                  className={`grid grid-cols-1 ${
                    viewLevel >= 6 ? 'md:grid-cols-2' : 'md:grid-cols-1'
                  } gap-4`}
                >
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 text-xs text-slate-800 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-900">
                      Phần biểu thuế
                    </div>
                    <div className="text-sm font-bold text-blue-950">
                      {activeTpl.section || 'Đang cập nhật tên Phần'}
                    </div>
                    {activeTpl.sectionNote && (
                      <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                        {activeTpl.sectionNote}
                      </p>
                    )}
                    {viewLevel === 4 && activeTpl.desc4Vi && (
                      <div className="pt-2 mt-2 border-t border-blue-200/70">
                        <span className="font-bold text-blue-950">
                          Mô tả nhóm 4 số ({group4Digits}):{' '}
                        </span>
                        <span>{activeTpl.desc4Vi}</span>
                        {activeTpl.desc4En && (
                          <span className="text-slate-500 italic"> ({activeTpl.desc4En})</span>
                        )}
                      </div>
                    )}
                  </div>

                  {viewLevel >= 6 && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs text-slate-800 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                        Chương biểu thuế
                      </div>
                      <div className="text-sm font-bold text-emerald-950">
                        {activeTpl.chapter || `Chương ${chapter2Digits}`}
                      </div>
                      {activeTpl.chapterNote && (
                        <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                          {activeTpl.chapterNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {viewLevel === 6 && results.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                    <div className="text-xs font-bold text-slate-900">
                      Danh sách mã HS chi tiết thuộc phân nhóm {sub6Digits} ({results.length} mã):
                    </div>
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-xs">
                      {results.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div>
                            <span className="font-mono font-bold text-blue-900 mr-2">
                              {item.hsCode}
                            </span>
                            <span className="text-slate-800">
                              {item.templateData?.descriptionVi || item.descriptionVi}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setQuery(item.hsCode);
                              setSelectedHsId(item.id);
                              runLookup({ q: item.hsCode });
                            }}
                            className="self-start sm:self-auto rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            Xem đầy đủ 8 số
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {viewLevel === 8 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-800 leading-relaxed">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-amber-950">
                        Chính sách mặt hàng theo mã HS
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLegalModal({
                            title: `Cơ sở pháp lý & Chính sách mã HS ${activeItem.hsCode}`,
                            content: policyText,
                          })
                        }
                        className="text-xs font-semibold text-blue-800 hover:underline"
                      >
                        Xem chi tiết chính sách
                      </button>
                    </div>
                    <p>{policyText}</p>
                  </div>
                )}
              </div>
            </section>

            {viewLevel === 8 && (
              <>
                <section className="scroll-mt-20">
                  <div
                    style={{ backgroundColor: '#1e3a8a' }}
                    className="text-white rounded-t-2xl px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm border-b border-blue-800"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="px-3.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-950 font-extrabold text-base tracking-wide shadow-xs shrink-0">
                        MỤC I
                      </div>
                      <div>
                        <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                          BIỂU THUẾ VÀ CHÍNH SÁCH XUẤT NHẬP KHẨU (
                          {activeItem.country.nameVi.toUpperCase()})
                        </h2>
                        <p className="text-xs text-blue-100 mt-0.5">
                          Áp dụng cho chiều{' '}
                          <strong>{direction === 'IMPORT' ? 'Nhập khẩu' : 'Xuất khẩu'}</strong>
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-400/30 text-xs font-semibold shrink-0">
                      <span className="text-emerald-300">
                        Quốc gia: {activeItem.country.nameVi} ({activeItem.country.code})
                      </span>
                    </span>
                  </div>

                  <div className="bg-white rounded-b-2xl border-x border-b border-blue-200 p-5 sm:p-6 shadow-xs space-y-8">
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-2 border-b border-blue-100">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-900 border border-blue-200 font-bold text-sm flex items-center justify-center">
                            A
                          </span>
                          <div>
                            <h3 className="text-base font-bold text-blue-950">
                              Các mức thuế cơ bản áp dụng
                            </h3>
                            <p className="text-xs text-slate-600">
                              Thuế NK ưu đãi (MFN), thuế NK thông thường, VAT và thuế xuất khẩu
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-blue-950">
                              Thuế NK Ưu đãi (MFN)
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-800 text-white">
                              MFN
                            </span>
                          </div>
                          <div className="text-3xl font-extrabold text-blue-800 font-mono my-1 tabular-nums">
                            {mfnDisplay}
                          </div>
                          <p className="text-[11px] text-slate-600">
                            {activeTpl.nkMfnDoc
                              ? `Văn bản: ${activeTpl.nkMfnDoc}`
                              : 'Thuế suất nhập khẩu ưu đãi'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-blue-200/80 bg-blue-50/30 p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-blue-950">
                              Thuế NK Thông thường
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200">
                              NK TT
                            </span>
                          </div>
                          <div className="text-3xl font-extrabold text-red-700 font-mono my-1 tabular-nums">
                            {normalDisplay}
                          </div>
                          <p className="text-[11px] text-slate-600">
                            {activeTpl.nkTtDoc
                              ? `Văn bản: ${activeTpl.nkTtDoc}`
                              : 'Áp dụng ngoài diện ưu đãi MFN'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-blue-200/80 bg-white p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-blue-950">
                              Thuế Giá trị gia tăng
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                              VAT
                            </span>
                          </div>
                          <div className="text-3xl font-extrabold text-blue-900 font-mono my-1 tabular-nums">
                            {vatDisplay}
                          </div>
                          <p className="text-[11px] text-slate-600">
                            {activeTpl.vatDoc
                              ? `Văn bản: ${activeTpl.vatDoc}`
                              : 'Thuế suất GTGT khâu nhập khẩu'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-blue-200/80 bg-white p-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-blue-950">Thuế Xuất khẩu</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              XK
                            </span>
                          </div>
                          <div className="text-3xl font-extrabold text-emerald-700 font-mono my-1 tabular-nums">
                            {exportDisplay}
                          </div>
                          <p className="text-[11px] text-slate-600">
                            {activeTpl.exportDoc
                              ? `Văn bản: ${activeTpl.exportDoc}`
                              : 'Thuế suất xuất khẩu áp dụng'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-blue-50/40 border border-blue-200/80 rounded-xl p-3.5 text-xs">
                        <div className="flex items-center justify-between px-2 py-1 border-b sm:border-b-0 sm:border-r border-blue-200/70">
                          <span className="text-slate-700 font-medium">Thuế TTĐB:</span>
                          <span className="font-bold text-blue-950">{specialTaxDisplay}</span>
                        </div>
                        <div className="flex items-center justify-between px-2 py-1 border-b sm:border-b-0 sm:border-r border-blue-200/70">
                          <span className="text-slate-700 font-medium">Thuế BVMT:</span>
                          <span className="font-bold text-blue-950">{envTaxDisplay}</span>
                        </div>
                        <div className="flex items-center justify-between px-2 py-1">
                          <span className="text-slate-700 font-medium">Giảm VAT:</span>
                          <span className="font-bold text-emerald-700">
                            {String(activeTpl.vatReduction || '').trim() ||
                              'Theo quy định hiện hành'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4 pb-2 border-b border-blue-100">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-900 border border-blue-200 font-bold text-sm flex items-center justify-center">
                            B
                          </span>
                          <div>
                            <h3 className="text-base font-bold text-blue-950">
                              Biểu thuế ưu đãi đặc biệt FTA
                            </h3>
                            <p className="text-xs text-slate-600">
                              Tra cứu nhanh mức thuế ưu đãi đặc biệt theo từng hiệp định thương mại tự do
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={ftaQuery}
                            onChange={(e) => setFtaQuery(e.target.value)}
                            placeholder="Lọc FTA, C/O..."
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
                          />
                          <select
                            value={ftaRegion}
                            onChange={(e) => setFtaRegion(e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
                          >
                            <option value="ALL">Tất cả khu vực</option>
                            <option value="CHINA">Trung Quốc / RCEP</option>
                            <option value="ASEAN">ASEAN</option>
                            <option value="ASIA">Châu Á khác</option>
                            <option value="EU_UK">EU / Anh</option>
                            <option value="CPTPP">CPTPP</option>
                          </select>
                        </div>
                      </div>

                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase">
                              <th className="py-2.5 px-3">Hiệp định</th>
                              <th className="py-2.5 px-3">Đối tác</th>
                              <th className="py-2.5 px-3">Mẫu C/O</th>
                              <th className="py-2.5 px-3 text-center">Thuế suất</th>
                              <th className="py-2.5 px-3">Quy tắc xuất xứ</th>
                              <th className="py-2.5 px-3">Văn bản</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredFtaRows.map((row) => (
                              <tr key={row.agreement} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-3 font-mono font-bold text-blue-950">
                                  {row.agreement}
                                </td>
                                <td className="py-2.5 px-3 text-slate-700">{row.partner}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-700">
                                  {row.coForm}
                                </td>
                                <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                                  {row.rate2026}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-600">
                                  {row.originRule}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600">{row.decree}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}