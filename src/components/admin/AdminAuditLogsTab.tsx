'use client';

import React, { useState } from 'react';

export type AuditCategoryFilter =
  | 'ALL'
  | 'TRA_CUU'
  | 'CHINH_SUA'
  | 'THANH_VIEN'
  | 'HE_THONG';

export interface AuditLogItem {
  id: string;
  action: string;
  category: string;
  actorEmail: string;
  actorRole: string;
  target?: string | null;
  summary: string;
  changes?: string | null;
  createdAt: string;
}

export interface AuditLogFilterParams {
  category: AuditCategoryFilter;
  q: string;
  dateFrom: string;
  dateTo: string;
}

interface AdminAuditLogsTabProps {
  logs: AuditLogItem[];
  loading: boolean;
  categoryFilter: AuditCategoryFilter;
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  onCategoryChange: (nextCategory: AuditCategoryFilter) => void;
  onSearchChange: (nextQuery: string) => void;
  onDateFromChange: (nextDateFrom: string) => void;
  onDateToChange: (nextDateTo: string) => void;
  onFilterSubmit: (params?: Partial<AuditLogFilterParams>) => void | Promise<void>;
}

function formatCount(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

function formatDateTimeFull(iso: string): { dateStr: string; timeStr: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { dateStr: '—', timeStr: '—' };
  }
  return {
    dateStr: d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }),
    timeStr: d.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'Asia/Ho_Chi_Minh',
    }),
  };
}

function renderCategoryBadge(category: string) {
  if (category === 'CHINH_SUA') {
    return (
      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900">
        CHỈNH SỬA
      </span>
    );
  }
  if (category === 'THANH_VIEN') {
    return (
      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-900">
        THÀNH VIÊN
      </span>
    );
  }
  if (category === 'TRA_CUU') {
    return (
      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-900">
        TRA CỨU
      </span>
    );
  }
  return (
    <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 text-slate-800">
      HỆ THỐNG
    </span>
  );
}

export default function AdminAuditLogsTab({
  logs,
  loading,
  categoryFilter,
  searchQuery,
  dateFrom,
  dateTo,
  onCategoryChange,
  onSearchChange,
  onDateFromChange,
  onDateToChange,
  onFilterSubmit,
}: AdminAuditLogsTabProps) {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Backlog Lịch Sử Tra Cứu, Chỉnh Sửa &amp; Thay Đổi Hệ Thống
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Lưu đầy đủ người thao tác, ngày tháng năm &amp; thời gian chi tiết, cùng nội dung thay
            đổi để đối soát khi có dấu hiệu bất thường.
          </p>
        </div>
        <span className="text-xs font-mono font-bold text-blue-900 bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg shrink-0">
          {formatCount(logs.length)} bản ghi
        </span>
      </div>

      {/* Bộ lọc tra cứu backlog */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Tìm theo người thực hiện / nội dung / đối tượng
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void onFilterSubmit();
              }
            }}
            placeholder="Email admin, mã HS, thao tác..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Nhóm hoạt động
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => {
              const nextCat = e.target.value as AuditCategoryFilter;
              onCategoryChange(nextCat);
              void onFilterSubmit({ category: nextCat });
            }}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="ALL">Tất cả hoạt động</option>
            <option value="TRA_CUU">Tra cứu &amp; xem dữ liệu</option>
            <option value="CHINH_SUA">Chỉnh sửa &amp; cập nhật HS/Template</option>
            <option value="THANH_VIEN">Quản trị &amp; duyệt thành viên</option>
            <option value="HE_THONG">Đăng nhập / hệ thống</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Từ ngày</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => onDateFromChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Đến ngày</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => onDateToChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div className="lg:col-span-1 flex items-end">
          <button
            type="button"
            disabled={loading}
            onClick={() => void onFilterSubmit()}
            className="w-full rounded-xl bg-blue-950 hover:bg-blue-900 text-white py-2 text-xs font-bold transition disabled:opacity-50"
          >
            Lọc
          </button>
        </div>
      </div>

      {/* Bảng lịch sử chi tiết */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase">
              <th className="py-3 px-3">Ngày / Giờ</th>
              <th className="py-3 px-3">Người thực hiện</th>
              <th className="py-3 px-3">Loại</th>
              <th className="py-3 px-3">Thao tác &amp; Nội dung</th>
              <th className="py-3 px-3">Chi tiết thay đổi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Đang tải lịch sử hoạt động...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Chưa có bản ghi lịch sử nào phù hợp bộ lọc.
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                const dt = formatDateTimeFull(log.createdAt);
                const isExpanded = expandedLogId === log.id;
                return (
                  <tr key={log.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-slate-900">{dt.dateStr}</div>
                      <div className="text-[11px] text-emerald-700 font-semibold">
                        {dt.timeStr}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-blue-950">{log.actorEmail}</div>
                      <div className="text-[10px] font-mono font-bold text-slate-500 uppercase">
                        {log.actorRole}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {renderCategoryBadge(log.category)}
                      <div className="text-[10px] font-mono text-slate-500 mt-1">
                        {log.action}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">{log.summary}</div>
                      {log.target && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Đối tượng:{' '}
                          <span className="font-mono font-semibold text-blue-900">
                            {log.target}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 max-w-md">
                      {log.changes ? (
                        <div>
                          <button
                            type="button"
                            onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                            className="text-[11px] font-semibold text-blue-800 hover:underline"
                          >
                            {isExpanded ? 'Thu gọn chi tiết' : 'Xem thông tin thay đổi'}
                          </button>
                          {isExpanded && (
                            <pre className="mt-1.5 p-2.5 rounded-lg bg-slate-900 text-emerald-300 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap break-all">
                              {log.changes}
                            </pre>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">
                          Không có thay đổi trường dữ liệu
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}