'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

export interface HsCodeRecord {
  id: string;
  countryCode: string;
  hsCode: string;
  descriptionVi: string;
  descriptionEn?: string | null;
  unit?: string | null;
  templateData?: Record<string, unknown> | null;
  updatedAt?: string;
}

interface AdminHsReportTabProps {
  onTotalCountChange?: (total: number) => void;
}

export default function AdminHsReportTab({ onTotalCountChange }: AdminHsReportTabProps) {
  const [items, setItems] = useState<HsCodeRecord[]>([]);
  const [totalSystem, setTotalSystem] = useState(0);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Bộ lọc
  const [countryCode, setCountryCode] = useState('ALL');
  const [keyword, setKeyword] = useState('');
  const [unitFilter, setUnitFilter] = useState('');
  const [selectedField, setSelectedField] = useState('');
  const [fieldValue, setFieldValue] = useState('');

  // Dòng đang mở xem chi tiết toàn bộ templateData
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (countryCode !== 'ALL') params.set('countryCode', countryCode);
      if (keyword.trim()) params.set('q', keyword.trim());
      if (unitFilter.trim()) params.set('unit', unitFilter.trim());
      if (selectedField.trim() && fieldValue.trim()) {
        params.set('field', selectedField.trim());
        params.set('fieldValue', fieldValue.trim());
      }

      const res = await fetch(`/api/admin/hs-codes?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Không thể tải báo cáo HS Code.');
        return;
      }

      setItems(Array.isArray(data.items) ? data.items : []);
      const sysCount = Number(data.totalSystemHsCodes ?? 0);
      setTotalSystem(sysCount);
      onTotalCountChange?.(sysCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối khi tải báo cáo.');
    } finally {
      setLoading(false);
    }
  }, [countryCode, keyword, unitFilter, selectedField, fieldValue, onTotalCountChange]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleDeleteRow = async (row: HsCodeRecord) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa mã HS ${row.hsCode} (${row.countryCode}) khỏi hệ thống không?`
    );
    if (!confirmed) return;

    setDeletingId(row.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/hs-codes/${row.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || `Không thể xóa mã HS ${row.hsCode}.`);
        return;
      }

      setItems((prev) => prev.filter((item) => item.id !== row.id));
      if (expandedId === row.id) {
        setExpandedId(null);
      }
      const nextTotal = Math.max(0, totalSystem - 1);
      setTotalSystem(nextTotal);
      onTotalCountChange?.(nextTotal);
      setNotice(`Đã xóa mã HS ${row.hsCode} (${row.countryCode}) khỏi hệ thống.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối khi xóa mã HS.');
    } finally {
      setDeletingId(null);
    }
  };

  // Tập hợp các key có trong templateData để lọc nhanh theo trường cụ thể
  const availableTemplateKeys = useMemo(() => {
    const keySet = new Set<string>();
    for (const row of items) {
      if (row.templateData && typeof row.templateData === 'object') {
        Object.keys(row.templateData).forEach((k) => keySet.add(k));
      }
    }
    return Array.from(keySet).sort();
  }, [items]);

  const resetFilters = () => {
    setCountryCode('ALL');
    setKeyword('');
    setUnitFilter('');
    setSelectedField('');
    setFieldValue('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Báo cáo chi tiết HS Code</h2>
          <p className="text-sm text-slate-500">
            Toàn bộ mã HS đã đưa lên hệ thống, hỗ trợ lọc đa trường, xem chi tiết và xóa mã trùng lặp hoặc hết hiệu lực.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
            Hiển thị: {items.length} / Tổng hệ thống: {totalSystem}
          </span>
          <button
            type="button"
            onClick={fetchReport}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Làm mới
          </button>
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800">Bộ lọc dữ liệu HS Code</h3>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Xóa bộ lọc
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Thị trường</label>
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="ALL">Tất cả thị trường</option>
              <option value="VN">Việt Nam (VN)</option>
              <option value="CN">Trung Quốc (CN)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Mã HS / Mô tả / Từ khóa
            </label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="VD: 09012110, cà phê, thuế..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Đơn vị tính</label>
            <input
              type="text"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              placeholder="VD: kg, con, bộ..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Trường trong Template
            </label>
            <select
              value={selectedField}
              onChange={(e) => setSelectedField(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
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
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Giá trị trường lọc
            </label>
            <input
              type="text"
              value={fieldValue}
              onChange={(e) => setFieldValue(e.target.value)}
              disabled={!selectedField}
              placeholder={selectedField ? `Lọc theo ${selectedField}...` : 'Chọn trường trước'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 disabled:bg-slate-100"
            />
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Bảng danh sách chi tiết */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Thị trường</th>
                <th className="px-4 py-3">Mã HS</th>
                <th className="px-4 py-3">Mô tả tiếng Việt</th>
                <th className="px-4 py-3">Mô tả tiếng Anh</th>
                <th className="px-4 py-3">Đơn vị tính</th>
                <th className="px-4 py-3">Cập nhật lúc</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Đang tải dữ liệu báo cáo...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Không có mã HS nào khớp với điều kiện lọc.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const isExpanded = expandedId === row.id;
                  const isDeleting = deletingId === row.id;
                  const tplEntries =
                    row.templateData && typeof row.templateData === 'object'
                      ? Object.entries(row.templateData).filter(
                          ([, v]) => v !== null && v !== undefined && String(v).trim() !== ''
                        )
                      : [];

                  return (
                    <React.Fragment key={row.id}>
                      <tr className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-medium text-slate-700">{row.countryCode}</td>
                        <td className="px-4 py-3 font-mono font-semibold text-emerald-700">
                          {row.hsCode}
                        </td>
                        <td className="px-4 py-3 text-slate-800">{row.descriptionVi}</td>
                        <td className="px-4 py-3 text-slate-600">{row.descriptionEn || '—'}</td>
                        <td className="px-4 py-3 text-slate-700">{row.unit || '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {row.updatedAt
                            ? new Date(row.updatedAt).toLocaleString('vi-VN')
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : row.id)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {isExpanded ? 'Ẩn' : `Xem (${tplEntries.length} trường)`}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteRow(row)}
                              className="rounded-lg border border-rose-300 bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {isDeleting ? 'Đang xóa...' : 'Xóa'}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50">
                          <td colSpan={7} className="px-5 py-4">
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                              Nội dung chi tiết Template — Mã HS {row.hsCode} ({row.countryCode})
                            </div>
                            {tplEntries.length === 0 ? (
                              <p className="text-xs text-slate-500">Không có dữ liệu template bổ sung.</p>
                            ) : (
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {tplEntries.map(([k, v]) => (
                                  <div
                                    key={k}
                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                                  >
                                    <div className="font-mono font-medium text-slate-500">{k}</div>
                                    <div className="mt-0.5 break-words font-medium text-slate-900">
                                      {String(v)}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}