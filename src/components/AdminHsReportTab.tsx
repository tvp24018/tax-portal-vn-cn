'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HsTemplateDetailView from '@/components/HsTemplateDetailView';

interface HsReportItem {
  id: string;
  countryCode: string;
  hsCode: string;
  descriptionVi: string;
  descriptionEn?: string | null;
  unit?: string | null;
  templateData?: Record<string, string | number | null | undefined> | null;
  updatedAt?: string;
  createdAt?: string;
}

interface AdminHsReportTabProps {
  onTotalCountChange?: (total: number) => void;
}

function formatDateTime(iso?: string): { time: string; date: string } {
  if (!iso) return { time: '—', date: '—' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { time: '—', date: '—' };
  return {
    time: d.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Ho_Chi_Minh',
    }),
    date: d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }),
  };
}

export default function AdminHsReportTab({ onTotalCountChange }: AdminHsReportTabProps) {
  const [items, setItems] = useState<HsReportItem[]>([]);
  const [totalSystem, setTotalSystem] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [bannerMsg, setBannerMsg] = useState<string>('');

  // Bộ lọc dữ liệu HS Code
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [keyword, setKeyword] = useState<string>('');
  const [unitFilter, setUnitFilter] = useState<string>('');
  const [templateField, setTemplateField] = useState<string>('');
  const [templateValue, setTemplateValue] = useState<string>('');

  // ID hàng đang mở chi tiết hoặc đang ẩn
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/hs-codes?limit=300', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error || 'Không tải được danh sách báo cáo HS Code.');
        return;
      }
      const list: HsReportItem[] = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.data)
          ? data.data
          : [];
      const sysTotal =
        typeof data.totalSystemHsCodes === 'number' ? data.totalSystemHsCodes : list.length;

      setItems(list);
      setTotalSystem(sysTotal);
      if (onTotalCountChange) {
        onTotalCountChange(sysTotal);
      }
    } catch {
      setErrorMsg('Lỗi kết nối khi tải báo cáo HS Code.');
    } finally {
      setLoading(false);
    }
  }, [onTotalCountChange]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const availableTemplateKeys = useMemo(() => {
    const keySet = new Set<string>();
    for (const item of items) {
      if (item.templateData && typeof item.templateData === 'object') {
        for (const k of Object.keys(item.templateData)) {
          keySet.add(k);
        }
      }
    }
    return Array.from(keySet).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const uq = unitFilter.trim().toLowerCase();
    const tvq = templateValue.trim().toLowerCase();

    return items.filter((item) => {
      if (hiddenIds[item.id]) return false;
      if (countryFilter !== 'ALL' && item.countryCode !== countryFilter) return false;

      if (q) {
        const matchCode = (item.hsCode || '').toLowerCase().includes(q);
        const matchVi = (item.descriptionVi || '').toLowerCase().includes(q);
        const matchEn = (item.descriptionEn || '').toLowerCase().includes(q);
        if (!matchCode && !matchVi && !matchEn) return false;
      }

      if (uq) {
        const uVal = String(
          item.unit || (item.templateData && item.templateData.unitVi) || ''
        ).toLowerCase();
        if (!uVal.includes(uq)) return false;
      }

      if (templateField) {
        const rawVal = item.templateData ? item.templateData[templateField] : '';
        const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal).toLowerCase();
        if (tvq && !strVal.includes(tvq)) return false;
      }

      return true;
    });
  }, [items, hiddenIds, countryFilter, keyword, unitFilter, templateField, templateValue]);

  function resetFilters() {
    setCountryFilter('ALL');
    setKeyword('');
    setUnitFilter('');
    setTemplateField('');
    setTemplateValue('');
  }

  async function handleDeleteHsCode(item: HsReportItem) {
    setBannerMsg('');
    setErrorMsg('');
    setDeletingId(item.id);
    try {
      const res = await fetch(`/api/admin/hs-codes?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error || `Không thể xóa mã HS ${item.hsCode}.`);
        return;
      }
      if (expandedId === item.id) {
        setExpandedId(null);
      }
      setBannerMsg(`Đã xóa mã HS ${item.hsCode} (${item.countryCode}) khỏi hệ thống.`);
      await loadReport();
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa mã HS.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Thẻ tiêu đề báo cáo */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-3">
        <h3 className="text-lg font-extrabold text-slate-900">Báo cáo chi tiết HS Code</h3>
        <p className="text-xs sm:text-sm text-slate-600">
          Toàn bộ mã HS đã đưa lên hệ thống, hỗ trợ lọc đa trường, xem chi tiết và xóa mã trùng
          lặp hoặc hết hiệu lực.
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold font-mono tabular-nums">
            Hiển thị: {filteredItems.length} / Tổng hệ thống: {totalSystem}
          </span>
          <button
            type="button"
            onClick={() => void loadReport()}
            disabled={loading}
            className="px-4 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition disabled:opacity-50"
          >
            {loading ? 'Đang tải...' : 'Làm mới'}
          </button>
        </div>
      </section>

      {/* Bộ lọc dữ liệu HS Code */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900">Bộ lọc dữ liệu HS Code</h4>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-blue-800 hover:underline"
          >
            Xóa bộ lọc
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Thị trường</label>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Tất cả thị trường</option>
              <option value="VN">Việt Nam (VN)</option>
              <option value="CN">Trung Quốc (CN)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Mã HS / Mô tả / Từ khóa
            </label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="VD: 09012110, cà phê..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Đơn vị tính</label>
            <input
              type="text"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              placeholder="VD: kg, con, bộ..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Trường trong Template
            </label>
            <select
              value={templateField}
              onChange={(e) => {
                setTemplateField(e.target.value);
                if (!e.target.value) setTemplateValue('');
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">-- Chọn trường lọc --</option>
              {availableTemplateKeys.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Giá trị trường lọc
            </label>
            <input
              type="text"
              disabled={!templateField}
              value={templateValue}
              onChange={(e) => setTemplateValue(e.target.value)}
              placeholder={templateField ? `Nhập giá trị ${templateField}...` : 'Chọn trường trước'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
            />
          </div>
        </div>
      </section>

      {bannerMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800">
          {bannerMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Bảng báo cáo & khối chi tiết template tiếng Việt phân tầng */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
              <th className="py-3 px-3">Thị trường</th>
              <th className="py-3 px-3">Mã HS</th>
              <th className="py-3 px-3">Mô tả tiếng Việt</th>
              <th className="py-3 px-3">Mô tả tiếng Anh</th>
              <th className="py-3 px-3">Đơn vị tính</th>
              <th className="py-3 px-3">Cập nhật lúc</th>
              <th className="py-3 px-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  Đang tải dữ liệu báo cáo HS Code...
                </td>
              </tr>
            ) : filteredItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  Không có mã HS nào khớp với điều kiện lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => {
                const isExpanded = expandedId === item.id;
                const dt = formatDateTime(item.updatedAt || item.createdAt);
                const displayUnit =
                  item.unit ||
                  (item.templateData && item.templateData.unitVi
                    ? String(item.templateData.unitVi)
                    : '—');

                return (
                  <React.Fragment key={item.id}>
                    <tr className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                        {item.countryCode}
                      </td>
                      <td className="py-3.5 px-3 font-mono font-bold text-emerald-700 whitespace-nowrap">
                        {item.hsCode}
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-900">
                        {item.descriptionVi || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-slate-700">
                        {item.descriptionEn || '—'}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {displayUnit}
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        <div>{dt.time}</div>
                        <div>{dt.date}</div>
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : item.id)}
                            className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 px-2.5 py-1 text-xs font-semibold transition"
                          >
                            {isExpanded ? 'Thu gọn' : 'Chi tiết'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setHiddenIds((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 px-2.5 py-1 text-xs font-semibold transition"
                          >
                            Ẩn
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDeleteHsCode(item)}
                            className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50"
                          >
                            {deletingId === item.id ? 'Đang xóa...' : 'Xóa'}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td colSpan={7} className="p-4 bg-slate-50/60">
                          <HsTemplateDetailView
                            hsCode={item.hsCode}
                            countryCode={item.countryCode}
                            descriptionVi={item.descriptionVi}
                            descriptionEn={item.descriptionEn}
                            unit={item.unit}
                            templateData={item.templateData}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}