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

type PageSizeOption = 50 | 100 | 200 | 500 | 1000 | 'ALL';

const PAGE_SIZE_OPTIONS: { value: PageSizeOption; label: string }[] = [
  { value: 50, label: '50 / trang' },
  { value: 100, label: '100 / trang' },
  { value: 200, label: '200 / trang' },
  { value: 500, label: '500 / trang' },
  { value: 1000, label: '1000 / trang' },
  { value: 'ALL', label: 'Tất cả' },
];

function formatDateTime(iso?: string): { time: string; date: string; full: string } {
  if (!iso) return { time: '—', date: '—', full: '—' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { time: '—', date: '—', full: '—' };
  const time = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  const date = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  return { time, date, full: `${time} ${date}` };
}

function escapeXml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildSpreadsheetXml(rows: Record<string, unknown>[], headers: string[]): string {
  const headerCells = headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('');

  const bodyRows = rows
    .map((row) => {
      const cells = headers
        .map((h) => {
          const val = row[h];
          const text = val === null || val === undefined ? '' : String(val);
          return `<Cell><Data ss:Type="String">${escapeXml(text)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="BaoCao_HS_Code">
    <Table>
      <Row>${headerCells}</Row>
      ${bodyRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

function buildPaginationPages(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 2);
  const end = Math.min(total - 1, current + 2);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export default function AdminHsReportTab({ onTotalCountChange }: AdminHsReportTabProps) {
  const [items, setItems] = useState<HsReportItem[]>([]);
  const [totalSystem, setTotalSystem] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [bulkDeleting, setBulkDeleting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [bannerMsg, setBannerMsg] = useState<string>('');

  // Bộ lọc dữ liệu HS Code
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [keyword, setKeyword] = useState<string>('');
  const [unitFilter, setUnitFilter] = useState<string>('');
  const [templateField, setTemplateField] = useState<string>('');
  const [templateValue, setTemplateValue] = useState<string>('');

  // Phân trang
  const [pageSize, setPageSize] = useState<PageSizeOption>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Chọn nhiều mã HS Code
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // ID hàng đang mở chi tiết hoặc đang ẩn hoặc đang xóa
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchHsCodeList = useCallback(async (limit: number) => {
    const res = await fetch(`/api/admin/hs-codes?limit=${limit}`, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Không tải được danh sách báo cáo HS Code.');
    }
    const list: HsReportItem[] = Array.isArray(data.items)
      ? data.items
      : Array.isArray(data.data)
        ? data.data
        : [];
    const sysTotal =
      typeof data.totalSystemHsCodes === 'number' ? data.totalSystemHsCodes : list.length;
    return { list, sysTotal };
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { list, sysTotal } = await fetchHsCodeList(5000);
      setItems(list);
      setTotalSystem(sysTotal);
      if (onTotalCountChange) {
        onTotalCountChange(sysTotal);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Lỗi kết nối khi tải báo cáo HS Code.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchHsCodeList, onTotalCountChange]);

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

  const filterItem = useCallback(
    (item: HsReportItem, includeHidden = false) => {
      if (!includeHidden && hiddenIds[item.id]) return false;
      if (countryFilter !== 'ALL' && item.countryCode !== countryFilter) return false;

      const q = keyword.trim().toLowerCase();
      if (q) {
        const matchCode = (item.hsCode || '').toLowerCase().includes(q);
        const matchVi = (item.descriptionVi || '').toLowerCase().includes(q);
        const matchEn = (item.descriptionEn || '').toLowerCase().includes(q);
        if (!matchCode && !matchVi && !matchEn) return false;
      }

      const uq = unitFilter.trim().toLowerCase();
      if (uq) {
        const uVal = String(
          item.unit || (item.templateData && item.templateData.unitVi) || ''
        ).toLowerCase();
        if (!uVal.includes(uq)) return false;
      }

      if (templateField) {
        const rawVal = item.templateData ? item.templateData[templateField] : '';
        const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal).toLowerCase();
        const tvq = templateValue.trim().toLowerCase();
        if (tvq && !strVal.includes(tvq)) return false;
      }

      return true;
    },
    [hiddenIds, countryFilter, keyword, unitFilter, templateField, templateValue]
  );

  const filteredItems = useMemo(
    () => items.filter((item) => filterItem(item, false)),
    [items, filterItem]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [countryFilter, keyword, unitFilter, templateField, templateValue, pageSize]);

  const totalPages = useMemo(() => {
    if (pageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(filteredItems.length / pageSize));
  }, [filteredItems.length, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedItems = useMemo(() => {
    if (pageSize === 'ALL') return filteredItems;
    const startIdx = (currentPage - 1) * pageSize;
    return filteredItems.slice(startIdx, startIdx + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  const allVisibleSelected = useMemo(() => {
    if (paginatedItems.length === 0) return false;
    return paginatedItems.every((item) => selectedIds.has(item.id));
  }, [paginatedItems, selectedIds]);

  function toggleSelectRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const item of paginatedItems) next.delete(item.id);
      } else {
        for (const item of paginatedItems) next.add(item.id);
      }
      return next;
    });
  }

  function resetFilters() {
    setCountryFilter('ALL');
    setKeyword('');
    setUnitFilter('');
    setTemplateField('');
    setTemplateValue('');
    setCurrentPage(1);
  }

  async function handleExportExcel() {
    setBannerMsg('');
    setErrorMsg('');
    setExporting(true);
    try {
      const fullLimit = Math.max(totalSystem || 0, items.length, 50000);
      const { list } = await fetchHsCodeList(fullLimit);
      const exportRowsSource = list.filter((item) => filterItem(item, false));

      if (exportRowsSource.length === 0) {
        setErrorMsg('Không có dữ liệu HS Code nào để xuất Excel.');
        return;
      }

      const extraKeys = new Set<string>();
      for (const row of exportRowsSource) {
        if (row.templateData && typeof row.templateData === 'object') {
          for (const k of Object.keys(row.templateData)) {
            extraKeys.add(k);
          }
        }
      }
      const sortedExtraKeys = Array.from(extraKeys).sort();

      const baseHeaders = [
        'Thị trường',
        'Mã HS',
        'Mô tả tiếng Việt',
        'Mô tả tiếng Anh',
        'Đơn vị tính',
        'Cập nhật lúc',
      ];
      const headers = [...baseHeaders, ...sortedExtraKeys];

      const rowsForSheet = exportRowsSource.map((item) => {
        const dt = formatDateTime(item.updatedAt || item.createdAt);
        const displayUnit =
          item.unit ||
          (item.templateData && item.templateData.unitVi
            ? String(item.templateData.unitVi)
            : '');
        const record: Record<string, unknown> = {
          'Thị trường': item.countryCode || '',
          'Mã HS': item.hsCode || '',
          'Mô tả tiếng Việt': item.descriptionVi || '',
          'Mô tả tiếng Anh': item.descriptionEn || '',
          'Đơn vị tính': displayUnit,
          'Cập nhật lúc': dt.full,
        };
        for (const k of sortedExtraKeys) {
          const val = item.templateData ? item.templateData[k] : '';
          record[k] = val === null || val === undefined ? '' : String(val);
        }
        return record;
      });

      const xml = buildSpreadsheetXml(rowsForSheet, headers);
      const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `bao-cao-hs-code-${stamp}.xls`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setBannerMsg(
        `Đã xuất toàn bộ ${exportRowsSource.length.toLocaleString('en-US')} mã HS Code ra file Excel.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi xuất file Excel.');
    } finally {
      setExporting(false);
    }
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
      if (expandedId === item.id) setExpandedId(null);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      setBannerMsg(`Đã xóa mã HS ${item.hsCode} (${item.countryCode}) khỏi hệ thống.`);
      await loadReport();
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa mã HS.');
    } finally {
      setDeletingId(null);
    }
  }

  function handleBulkHide() {
    if (selectedIds.size === 0) return;
    setHiddenIds((prev) => {
      const next = { ...prev };
      for (const id of selectedIds) next[id] = true;
      return next;
    });
    setBannerMsg(`Đã ẩn tạm thời ${selectedIds.size} mã HS đã chọn.`);
    setSelectedIds(new Set());
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    const idsToDelete = Array.from(selectedIds);
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa ${idsToDelete.length} mã HS Code đã chọn khỏi hệ thống không?`
    );
    if (!confirmed) return;

    setBannerMsg('');
    setErrorMsg('');
    setBulkDeleting(true);

    let successCount = 0;
    const failedCodes: string[] = [];

    try {
      for (const id of idsToDelete) {
        const target = items.find((i) => i.id === id);
        try {
          const res = await fetch(`/api/admin/hs-codes?id=${encodeURIComponent(id)}`, {
            method: 'DELETE',
          });
          const data = await res.json();
          if (res.ok && data?.ok) {
            successCount += 1;
          } else {
            failedCodes.push(target?.hsCode || id);
          }
        } catch {
          failedCodes.push(target?.hsCode || id);
        }
      }

      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of idsToDelete) {
          if (!failedCodes.includes(items.find((i) => i.id === id)?.hsCode || id)) {
            next.delete(id);
          }
        }
        return next;
      });

      if (successCount > 0) {
        setBannerMsg(`Đã xóa thành công ${successCount} mã HS Code.`);
      }
      if (failedCodes.length > 0) {
        setErrorMsg(`Không xóa được ${failedCodes.length} mã: ${failedCodes.join(', ')}.`);
      }

      await loadReport();
    } finally {
      setBulkDeleting(false);
    }
  }

  const paginationPages = useMemo(
    () => buildPaginationPages(currentPage, totalPages),
    [currentPage, totalPages]
  );

  return (
    <div className="space-y-6">
      {/* Thẻ tiêu đề báo cáo & nút Xuất Excel */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-3">
        <h3 className="text-lg font-extrabold text-slate-900">Báo cáo chi tiết HS Code</h3>
        <p className="text-xs sm:text-sm text-slate-600">
          Toàn bộ mã HS đã đưa lên hệ thống, hỗ trợ lọc đa trường, chọn nhiều mã thao tác cùng
          lúc, xuất Excel và phân trang linh hoạt.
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
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={exporting || loading}
            className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition disabled:opacity-50"
          >
            {exporting ? 'Đang xuất Excel...' : 'Xuất Excel'}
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

      {/* Thanh thao tác nhiều mã HS Code khi có lựa chọn */}
      {selectedIds.size > 0 && (
        <section className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-semibold text-blue-950">
            Đã chọn <span className="font-mono font-bold">{selectedIds.size}</span> mã HS Code
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-lg border border-blue-300 bg-white hover:bg-blue-100 text-blue-900 px-3 py-1.5 text-xs font-semibold transition"
            >
              Bỏ chọn
            </button>
            <button
              type="button"
              onClick={handleBulkHide}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 px-3 py-1.5 text-xs font-semibold transition"
            >
              Ẩn ({selectedIds.size})
            </button>
            <button
              type="button"
              disabled={bulkDeleting}
              onClick={() => void handleBulkDelete()}
              className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50"
            >
              {bulkDeleting ? 'Đang xóa...' : `Xóa đã chọn (${selectedIds.size})`}
            </button>
          </div>
        </section>
      )}

      {/* Bảng báo cáo & khối chi tiết template tiếng Việt phân tầng */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3 px-2.5 w-10">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả trên trang"
                    checked={allVisibleSelected}
                    onChange={toggleSelectVisible}
                    className="h-4 w-4 rounded border-slate-300 accent-blue-700 cursor-pointer"
                  />
                </th>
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
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Đang tải dữ liệu báo cáo HS Code...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Không có mã HS nào khớp với điều kiện lọc hiện tại.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const isChecked = selectedIds.has(item.id);
                  const dt = formatDateTime(item.updatedAt || item.createdAt);
                  const displayUnit =
                    item.unit ||
                    (item.templateData && item.templateData.unitVi
                      ? String(item.templateData.unitVi)
                      : '—');

                  return (
                    <React.Fragment key={item.id}>
                      <tr className={`hover:bg-slate-50/80 ${isChecked ? 'bg-blue-50/40' : ''}`}>
                        <td className="py-3.5 px-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Chọn mã HS ${item.hsCode}`}
                            checked={isChecked}
                            onChange={() => toggleSelectRow(item.id)}
                            className="h-4 w-4 rounded border-slate-300 accent-blue-700 cursor-pointer"
                          />
                        </td>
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
                          <td colSpan={8} className="p-4 bg-slate-50/60">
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
        </div>

        {/* Thanh chọn số dòng / trang + Cụm nút phân trang kiểu ảnh 2 */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Số dòng mỗi trang:</span>
            <select
              aria-label="Chọn số dòng mỗi trang"
              value={String(pageSize)}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'ALL') {
                  setPageSize('ALL');
                } else {
                  setPageSize(Number(val) as PageSizeOption);
                }
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
            >
              {PAGE_SIZE_OPTIONS.map((opt) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] text-slate-500">
              (Trang {currentPage}/{totalPages} — {filteredItems.length} dòng)
            </span>
          </div>

          <nav aria-label="Phân trang báo cáo HS Code" className="inline-flex items-center">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(1)}
              aria-label="Trang đầu"
              className="h-8 min-w-[32px] px-2 border border-slate-300 bg-white text-[#337ab7] text-xs font-medium rounded-l hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
            >
              «
            </button>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="Trang trước"
              className="h-8 min-w-[32px] px-2 -ml-px border border-slate-300 bg-white text-[#337ab7] text-xs font-medium hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
            >
              ‹
            </button>

            {paginationPages.map((p, idx) =>
              p === 'ellipsis' ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="h-8 min-w-[32px] px-2 -ml-px border border-slate-300 bg-white text-slate-500 text-xs inline-flex items-center justify-center select-none"
                >
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCurrentPage(p)}
                  aria-current={currentPage === p ? 'page' : undefined}
                  className={`h-8 min-w-[32px] px-2.5 -ml-px border text-xs font-medium transition ${
                    currentPage === p
                      ? 'border-[#337ab7] bg-[#337ab7] text-white z-10'
                      : 'border-slate-300 bg-white text-[#337ab7] hover:bg-slate-100'
                  }`}
                >
                  {p}
                </button>
              )
            )}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Trang sau"
              className="h-8 min-w-[32px] px-2 -ml-px border border-slate-300 bg-white text-[#337ab7] text-xs font-medium hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
            >
              ›
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(totalPages)}
              aria-label="Trang cuối"
              className="h-8 min-w-[32px] px-2 -ml-px border border-slate-300 bg-white text-[#337ab7] text-xs font-medium rounded-r hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
            >
              »
            </button>
          </nav>
        </div>
      </section>
    </div>
  );
}