'use client';

import React, { useMemo } from 'react';

export interface DashboardUserItem {
  id: string;
  email: string;
  fullName?: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN_L1' | 'USER_L2' | string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | string;
  validUntil?: string | null;
  maxDevices?: number | null;
  createdAt?: string;
}

export interface DailyVisitPoint {
  dateKey: string;
  label: string;
  visits: number;
}

export interface MonthlyVisitRow {
  monthKey: string;
  monthLabel: string;
  visits: number;
  dailyAvg: number;
  delta: string;
}

export interface DashboardTrafficStats {
  totalVisits: number;
  todayVisits: number;
  monthVisits: number;
  monthDailyAvg: number;
  currentMonthLabel: string;
  dailyItems: DailyVisitPoint[];
  monthlyRows: MonthlyVisitRow[];
}

interface AdminDashboardTabProps {
  users: DashboardUserItem[];
  totalHsCodes: number;
  trafficStats: DashboardTrafficStats;
  dayRange: '7d' | '14d' | '30d';
  onGoToHsTemplate: () => void;
}

function formatInt(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

function formatDateDisplay(iso?: string | null): string {
  if (!iso) return 'Không giới hạn';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN');
}

function renderStatusBadge(st: string) {
  if (st === 'ACTIVE') {
    return (
      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
        ACTIVE
      </span>
    );
  }
  if (st === 'PENDING') {
    return (
      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
        PENDING
      </span>
    );
  }
  return (
    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
      {st}
    </span>
  );
}

export default function AdminDashboardTab({
  users,
  totalHsCodes,
  trafficStats,
  dayRange,
  onGoToHsTemplate,
}: AdminDashboardTabProps) {
  const stats = useMemo(() => {
    const admins = users.filter((u) => u.role === 'ADMIN_L1' || u.role === 'SUPER_ADMIN');
    const pendingAll = users.filter((u) => u.status === 'PENDING').length;
    const activeAll = users.filter((u) => u.status === 'ACTIVE').length;
    const inactiveAll = users.filter(
      (u) => u.status === 'SUSPENDED' || u.status === 'EXPIRED' || u.status === 'INACTIVE'
    ).length;
    const activeRatio =
      users.length > 0 ? `${((activeAll / users.length) * 100).toFixed(1)}%` : '0.0%';

    return {
      totalAll: users.length,
      pendingAll,
      activeAll,
      inactiveAll,
      adminCount: admins.length,
      activeRatio,
    };
  }, [users]);

  const maxDailyVisits = useMemo(
    () => Math.max(...trafficStats.dailyItems.map((d) => d.visits), 1),
    [trafficStats.dailyItems]
  );

  const dailyRangeCaption =
    dayRange === '7d'
      ? 'Số lượt truy cập trang chính thực tế mỗi ngày (7 ngày gần nhất)'
      : dayRange === '30d'
        ? 'Số lượt truy cập trang chính thực tế mỗi ngày (30 ngày gần nhất)'
        : 'Số lượt truy cập trang chính thực tế mỗi ngày (14 ngày gần nhất)';

  return (
    <div className="space-y-6">
      {/* 2 thẻ tổng quan */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tổng HS Code đã cập nhật
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
              DANH MỤC HS
            </span>
          </div>
          <div className="mt-3 text-4xl font-extrabold text-emerald-700 font-mono tabular-nums">
            {formatInt(totalHsCodes)}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>Đồng bộ trực tiếp từ hệ thống HS Code</span>
            <button
              type="button"
              onClick={onGoToHsTemplate}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Quản lý HS Code →
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tổng tài khoản đã tạo
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-900 border border-blue-200 text-[11px] font-bold">
              HỆ THỐNG TÀI KHOẢN
            </span>
          </div>
          <div className="mt-3 text-4xl font-extrabold text-blue-950 font-mono tabular-nums">
            {formatInt(stats.totalAll)}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Tỷ lệ kích hoạt (Active):{' '}
              <strong className="text-emerald-700 font-mono tabular-nums">
                {stats.activeRatio}
              </strong>
            </span>
            <span>
              Đang hoạt động:{' '}
              <strong className="text-blue-900 font-mono tabular-nums">
                {formatInt(stats.activeAll)}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* 4 nhóm trạng thái & quyền hạn tài khoản */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Chi Tiết Trạng Thái &amp; Quyền Hạn Tài Khoản
            </h3>
            <p className="text-xs text-slate-500">
              Phân tách rõ số lượng tài khoản Active, Pending, Inactive và Admin
            </p>
          </div>
          <span className="text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg">
            4 nhóm tài khoản
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-950">Tài khoản ACTIVE</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white">
                ACTIVE
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {formatInt(stats.activeAll)}
            </div>
            <p className="text-[11px] text-emerald-900/80 mt-1">
              Đang hoạt động &amp; tra cứu bình thường
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-950">Tài khoản PENDING</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white">
                PENDING
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-amber-700 font-mono tabular-nums">
              {formatInt(stats.pendingAll)}
            </div>
            <p className="text-[11px] text-amber-900/80 mt-1">
              Đang chờ xác thực hoặc duyệt kích hoạt
            </p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-950">Tài khoản INACTIVE</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white">
                INACTIVE
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-rose-700 font-mono tabular-nums">
              {formatInt(stats.inactiveAll)}
            </div>
            <p className="text-[11px] text-rose-900/80 mt-1">
              Ngừng hoạt động hoặc hết hạn sử dụng
            </p>
          </div>

          <div className="rounded-xl border border-blue-900 bg-blue-950 text-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-200">Tài khoản ADMIN</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-400 text-blue-950">
                ADMIN
              </span>
            </div>
            <div className="mt-2 text-3xl font-extrabold text-emerald-400 font-mono tabular-nums">
              {formatInt(stats.adminCount)}
            </div>
            <p className="text-[11px] text-blue-200 mt-1">
              Quản trị hệ thống &amp; biên tập dữ liệu HS
            </p>
          </div>
        </div>
      </section>

      {/* Thống kê lượt truy cập trang chính */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              Thống Kê Lượt Truy Cập Trang Chính
            </h3>
            <p className="text-xs text-slate-500">
              Ghi nhận thực tế mỗi lượt mở trang tra cứu chính (tổng lũy kế, hôm nay và tháng hiện
              tại)
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            Dữ liệu truy cập thực tế
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-950 text-white rounded-2xl border border-blue-900 p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                Tổng lượt truy cập
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                TỔNG CỘNG
              </span>
            </div>
            <div className="mt-3 text-3xl sm:text-4xl font-extrabold text-emerald-400 font-mono tabular-nums">
              {formatInt(trafficStats.totalVisits)}
            </div>
            <p className="mt-3 pt-3 border-t border-blue-800 text-xs text-blue-200 flex items-center justify-between">
              <span>Tổng lượt vào trang chính</span>
              <strong className="text-white font-mono tabular-nums">Thực tế DB</strong>
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Lượt truy cập mỗi ngày
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-900 border border-blue-200">
                HÔM NAY
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-extrabold text-blue-900 font-mono tabular-nums">
                {formatInt(trafficStats.todayVisits)}
              </span>
              <span className="text-xs font-semibold text-emerald-700">lượt / ngày</span>
            </div>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex items-center justify-between">
              <span>Trung bình tháng này:</span>
              <strong className="text-slate-900 font-mono tabular-nums">
                {formatInt(trafficStats.monthDailyAvg)} lượt/ngày
              </strong>
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Lượt truy cập mỗi tháng
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {trafficStats.currentMonthLabel
                  ? `THÁNG ${trafficStats.currentMonthLabel}`
                  : 'THÁNG NÀY'}
              </span>
            </div>
            <div className="mt-3 text-3xl sm:text-4xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {formatInt(trafficStats.monthVisits)}
            </div>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex items-center justify-between">
              <span>Lũy kế trong tháng:</span>
              <strong className="text-emerald-700 font-mono tabular-nums">
                {formatInt(trafficStats.monthVisits)} lượt
              </strong>
            </p>
          </div>
        </div>
      </section>

      {/* Biểu đồ lượt truy cập theo ngày */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Biểu Đồ Lượt Truy Cập Theo Ngày
            </h3>
            <p className="text-xs text-slate-500">{dailyRangeCaption}</p>
          </div>
          <span className="text-[11px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
            Theo ngày
          </span>
        </div>

        {trafficStats.dailyItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Chưa có dữ liệu lượt truy cập theo ngày.
          </div>
        ) : (
          <div className="h-64 flex items-end gap-2 pt-6 pb-2 px-1 overflow-x-auto">
            {trafficStats.dailyItems.map((item) => {
              const heightPct =
                item.visits === 0
                  ? 4
                  : Math.max(12, Math.round((item.visits / maxDailyVisits) * 100));
              return (
                <div
                  key={item.dateKey}
                  className="flex-1 min-w-[28px] flex flex-col items-center justify-end h-full group"
                >
                  <span className="text-[10px] font-mono tabular-nums text-slate-600 mb-1">
                    {formatInt(item.visits)}
                  </span>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[32px] rounded-t-lg transition-all ${
                      item.visits === 0
                        ? 'bg-slate-200'
                        : 'bg-blue-800 group-hover:bg-emerald-600'
                    }`}
                    title={`${item.label}: ${formatInt(item.visits)} lượt`}
                  />
                  <span className="mt-2 text-[10px] font-mono text-slate-600">{item.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bảng theo tháng & danh sách tài khoản gần nhất */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              Chi Tiết Lượt Truy Cập Mỗi Tháng
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              Theo tháng thực tế
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase">
                  <th className="py-2.5 px-3">Tháng</th>
                  <th className="py-2.5 px-3 text-right">Lượt truy cập</th>
                  <th className="py-2.5 px-3 text-right">TB / ngày</th>
                  <th className="py-2.5 px-3 text-right">Biến động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {trafficStats.monthlyRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      Chưa có dữ liệu tháng.
                    </td>
                  </tr>
                ) : (
                  trafficStats.monthlyRows.map((row) => (
                    <tr key={row.monthKey} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {row.monthLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-blue-950">
                        {formatInt(row.visits)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {formatInt(row.dailyAvg)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                        {row.delta}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              Danh Sách Tài Khoản Gần Nhất
            </h3>
            <span className="text-[11px] font-semibold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
              Cập nhật trực tiếp
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase">
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Vai trò</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 px-3 text-right">Ngày hết hạn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.slice(0, 8).map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{u.email}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] font-bold text-blue-900">
                      {u.role}
                    </td>
                    <td className="py-2.5 px-3">{renderStatusBadge(u.status)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatDateDisplay(u.validUntil)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}