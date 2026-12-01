'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminHsTemplateManager from '@/components/AdminHsTemplateManager';
import AdminHsReportTab from '@/components/AdminHsReportTab';

export interface RecentUserRow {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string | null;
}

export interface AdminDashboardMetrics {
  hsTotal: number;
  hsVnCount: number;
  hsCnCount: number;
  hsAddedThisWeek: number;
  accountsTotal: number;
  activeCount: number;
  pendingCount: number;
  inactiveCount: number;
  adminCount: number;
  recentUsers: RecentUserRow[];
}

export interface HsFeedbackItem {
  id: string;
  countryCode: string;
  direction: string | null;
  hsCode: string | null;
  queryText: string | null;
  issueType: string;
  description: string;
  contactEmail: string | null;
  status: 'PENDING' | 'RESOLVED' | string;
  isRead: boolean;
  resolvedAt: string | null;
  resolvedBy: string | null;
  createdAt: string;
}

interface AdminDashboardWorkspaceProps {
  currentUserEmail: string;
  currentUserRole: string;
  metrics: AdminDashboardMetrics;
}

type AdminTabKey =
  | 'dashboard'
  | 'hs-template'
  | 'hs-report'
  | 'users'
  | 'member-home'
  | 'activity-logs'
  | 'feedback'
  | 'traffic';

const DAILY_SERIES_BY_RANGE: Record<
  '7d' | '14d' | '30d',
  { caption: string; items: Array<{ label: string; visits: number }> }
> = {
  '7d': {
    caption: 'Số lượt truy cập website mỗi ngày (7 ngày gần nhất)',
    items: [
      { label: '23/11', visits: 2980 },
      { label: '24/11', visits: 3210 },
      { label: '25/11', visits: 3490 },
      { label: '26/11', visits: 3360 },
      { label: '27/11', visits: 3620 },
      { label: '28/11', visits: 3715 },
      { label: '29/11', visits: 3842 },
    ],
  },
  '14d': {
    caption: 'Số lượt truy cập website mỗi ngày (14 ngày gần nhất)',
    items: [
      { label: '16/11', visits: 2410 },
      { label: '17/11', visits: 2680 },
      { label: '18/11', visits: 2850 },
      { label: '19/11', visits: 2790 },
      { label: '20/11', visits: 3040 },
      { label: '21/11', visits: 2590 },
      { label: '22/11', visits: 2480 },
      { label: '23/11', visits: 2980 },
      { label: '24/11', visits: 3210 },
      { label: '25/11', visits: 3490 },
      { label: '26/11', visits: 3360 },
      { label: '27/11', visits: 3620 },
      { label: '28/11', visits: 3715 },
      { label: '29/11', visits: 3842 },
    ],
  },
  '30d': {
    caption: 'Số lượt truy cập website theo mốc ngày (30 ngày gần nhất)',
    items: [
      { label: '01/11', visits: 2150 },
      { label: '05/11', visits: 2490 },
      { label: '10/11', visits: 2730 },
      { label: '15/11', visits: 2910 },
      { label: '20/11', visits: 3040 },
      { label: '25/11', visits: 3490 },
      { label: '29/11', visits: 3842 },
    ],
  },
};

const MONTHLY_TRAFFIC_2026 = [
  { month: 'T06/2026', visits: 58400, dailyAvg: 1947, delta: '+6.2%' },
  { month: 'T07/2026', visits: 64200, dailyAvg: 2071, delta: '+9.9%' },
  { month: 'T08/2026', visits: 71850, dailyAvg: 2318, delta: '+11.9%' },
  { month: 'T09/2026', visits: 79300, dailyAvg: 2643, delta: '+10.4%' },
  { month: 'T10/2026', visits: 86420, dailyAvg: 2788, delta: '+9.0%' },
  { month: 'T11/2026', visits: 94610, dailyAvg: 3154, delta: '+9.5%' },
];

const ISSUE_TYPE_LABELS: Record<string, string> = {
  WRONG_DATA: 'Thông tin bị sai',
  MISSING_DATA: 'Thiếu dữ liệu',
  WRONG_TAX: 'Thuế suất / FTA / chính sách',
  OTHER: 'Góp ý khác',
};

function formatInt(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

function formatDateVi(iso: string | null): string {
  if (!iso) return 'Không giới hạn';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN');
}

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN');
}

export default function AdminDashboardWorkspace({
  currentUserEmail,
  currentUserRole,
  metrics,
}: AdminDashboardWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<AdminTabKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dayRange, setDayRange] = useState<'7d' | '14d' | '30d'>('14d');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // State quản lý phản ánh của Super Admin
  const [feedbacks, setFeedbacks] = useState<HsFeedbackItem[]>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<'ALL' | 'PENDING' | 'RESOLVED'>('ALL');
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [pendingFeedbackCount, setPendingFeedbackCount] = useState(0);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = useState(0);
  const [selectedFeedback, setSelectedFeedback] = useState<HsFeedbackItem | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const loadFeedbacks = useCallback(async (filter: 'ALL' | 'PENDING' | 'RESOLVED' = 'ALL') => {
    setLoadingFeedback(true);
    try {
      const params = new URLSearchParams({ status: filter });
      const res = await fetch(`/api/feedback?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && Array.isArray(json.data)) {
        setFeedbacks(json.data);
        if (json.stats) {
          setPendingFeedbackCount(Number(json.stats.pendingCount || 0));
          setUnreadFeedbackCount(Number(json.stats.unreadCount || 0));
        }
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingFeedback(false);
    }
  }, []);

  useEffect(() => {
    loadFeedbacks(feedbackFilter);
  }, [loadFeedbacks, feedbackFilter]);

  const handleMarkRead = async (item: HsFeedbackItem) => {
    if (item.isRead) return;
    try {
      const res = await fetch(`/api/feedback/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: true }),
      });
      if (res.ok) {
        await loadFeedbacks(feedbackFilter);
      }
    } catch {
      // ignore
    }
  };

  const handleToggleResolved = async (item: HsFeedbackItem) => {
    const nextStatus = item.status === 'RESOLVED' ? 'PENDING' : 'RESOLVED';
    try {
      const res = await fetch(`/api/feedback/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          isRead: true,
          resolvedBy: currentUserEmail,
        }),
      });
      if (res.ok) {
        showToast(
          nextStatus === 'RESOLVED'
            ? 'Đã đánh dấu phản ánh là ĐÃ XỬ LÝ XONG.'
            : 'Đã chuyển phản ánh về trạng thái CHỜ XỬ LÝ.'
        );
        await loadFeedbacks(feedbackFilter);
        setSelectedFeedback((prev) =>
          prev && prev.id === item.id ? { ...prev, status: nextStatus, isRead: true } : prev
        );
      }
    } catch {
      showToast('Không thể cập nhật trạng thái phản ánh.');
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    try {
      const res = await fetch(`/api/feedback/${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Đã xóa phản ánh.');
        if (selectedFeedback?.id === id) setSelectedFeedback(null);
        await loadFeedbacks(feedbackFilter);
      }
    } catch {
      showToast('Không thể xóa phản ánh.');
    }
  };

  const activeRatio = useMemo(() => {
    if (!metrics.accountsTotal) return '0.0%';
    return `${((metrics.activeCount / metrics.accountsTotal) * 100).toFixed(1)}%`;
  }, [metrics.accountsTotal, metrics.activeCount]);

  const dailySeries = DAILY_SERIES_BY_RANGE[dayRange];
  const maxDailyVisits = useMemo(
    () => Math.max(...dailySeries.items.map((d) => d.visits), 1),
    [dailySeries]
  );
  const maxMonthlyVisits = useMemo(
    () => Math.max(...MONTHLY_TRAFFIC_2026.map((m) => m.visits), 1),
    []
  );

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error and redirect to login
    }
    window.location.href = '/login';
  };

  const navItems: Array<{
    key: AdminTabKey;
    title: string;
    subtitle: string;
    badge?: number;
  }> = [
    {
      key: 'dashboard',
      title: 'Dashboard',
      subtitle: 'Tổng quan, tài khoản & lượt truy cập',
    },
    {
      key: 'hs-template',
      title: 'HS Code & Template',
      subtitle: 'Cập nhật danh mục VN & Trung Quốc',
    },
    {
      key: 'hs-report',
      title: 'Báo cáo HS Code',
      subtitle: 'Chi tiết & bộ lọc dữ liệu xuất khẩu',
    },
    {
      key: 'users',
      title: 'Quản trị thành viên',
      subtitle: 'Trạng thái tài khoản & quyền hạn',
    },
    {
      key: 'member-home',
      title: 'Quản trị trang chủ thành viên',
      subtitle: 'Duyệt & gửi thông báo',
    },
    {
      key: 'activity-logs',
      title: 'Lịch sử hoạt động',
      subtitle: 'Tra cứu, chỉnh sửa & backlog kiểm tra',
    },
    {
      key: 'feedback',
      title: 'Xử lí phản ánh',
      subtitle: 'Tiếp nhận, đọc & đánh dấu đã xử lý',
      badge: pendingFeedbackCount,
    },
  ];

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-blue-950 text-white border border-blue-700 rounded-xl px-4 py-3 shadow-xl flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
          <span className="text-xs font-medium leading-relaxed">{toastMsg}</span>
        </div>
      )}

      <header className="lg:hidden sticky top-0 z-30 bg-blue-950 text-white px-4 py-3 flex items-center justify-between border-b border-blue-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500 text-blue-950 font-extrabold flex items-center justify-center text-xs">
            HS
          </div>
          <div>
            <div className="text-sm font-bold leading-tight">HS Tax Portal</div>
            <div className="text-[11px] text-blue-200">Admin Dashboard</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="p-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
          aria-label="Mở menu điều hướng"
        >
          Menu
        </button>
      </header>

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}

      <div className="flex-1 flex flex-col lg:flex-row max-w-[1440px] w-full mx-auto">
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-72 shrink-0 bg-blue-950 text-white flex flex-col justify-between transform transition-transform duration-200 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="p-5 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 text-blue-950 font-extrabold flex items-center justify-center text-sm shadow-sm">
                  HS
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                    Admin Workspace
                  </div>
                  <div className="text-base font-extrabold tracking-tight text-white">
                    HS Tax Portal
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-2 rounded-lg text-blue-200 hover:bg-blue-900 text-xs"
              >
                Đóng
              </button>
            </div>

            <div className="rounded-xl bg-blue-900/70 border border-blue-800 p-3.5">
              <div className="text-xs font-semibold text-white truncate">{currentUserEmail}</div>
              <div className="mt-2 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-400 text-blue-950 uppercase tracking-wider">
                  {currentUserRole}
                </span>
                <span className="text-[11px] text-emerald-300 font-medium">● Trực tuyến</span>
              </div>
            </div>

            <nav className="space-y-1.5" aria-label="Điều hướng quản trị">
              {navItems.map((item) => {
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.key);
                      setMobileMenuOpen(false);
                      if (item.key === 'feedback') loadFeedbacks(feedbackFilter);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl transition flex items-center justify-between ${
                      isActive
                        ? 'bg-blue-700 text-white'
                        : 'text-blue-200 hover:bg-blue-900 hover:text-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs ${isActive ? 'font-bold' : 'font-semibold'}`}>
                          {item.title}
                        </span>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[11px] ${
                          isActive ? 'text-blue-100' : 'text-blue-300/80'
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                    {isActive && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-5 border-t border-blue-900 space-y-2">
            <a
              href="/"
              className="block text-center w-full py-2.5 px-3 rounded-xl bg-blue-900 hover:bg-blue-800 text-xs font-semibold text-white transition"
            >
              Xem trang chủ tra cứu
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 px-3 rounded-xl border border-blue-800 hover:bg-red-950/60 hover:border-red-700 text-xs font-semibold text-blue-200 hover:text-red-200 transition"
            >
              Đăng xuất phiên
            </button>
          </div>
        </aside>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {activeTab === 'hs-template' && <AdminHsTemplateManager />}

          {activeTab === 'hs-report' && <AdminHsReportTab />}

          {activeTab === 'feedback' && (
            <section className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 uppercase">
                    Tiếp nhận phản ánh người dùng
                  </span>
                  <h1 className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900">
                    Xử Lí Phản Ánh Thông Tin Sai / Thiếu
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">
                    Chưa đọc: <strong className="text-rose-700">{unreadFeedbackCount}</strong> • Chờ xử
                    lý: <strong className="text-amber-700">{pendingFeedbackCount}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['ALL', 'PENDING', 'RESOLVED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFeedbackFilter(st)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                        feedbackFilter === st
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {st === 'ALL'
                        ? 'Tất cả'
                        : st === 'PENDING'
                        ? 'Chờ xử lý'
                        : 'Đã xử lý xong'}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => loadFeedbacks(feedbackFilter)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Tải lại
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                {loadingFeedback ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    Đang tải danh sách phản ánh...
                  </div>
                ) : feedbacks.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    Chưa có phản ánh nào trong mục này.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                          <th className="py-2.5 px-3">Xong</th>
                          <th className="py-2.5 px-3">Mã HS / Từ khóa</th>
                          <th className="py-2.5 px-3">Loại</th>
                          <th className="py-2.5 px-3">Nội dung phản ánh</th>
                          <th className="py-2.5 px-3">Trạng thái</th>
                          <th className="py-2.5 px-3">Thời gian</th>
                          <th className="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {feedbacks.map((item) => {
                          const isResolved = item.status === 'RESOLVED';
                          return (
                            <tr
                              key={item.id}
                              onClick={() => {
                                setSelectedFeedback(item);
                                handleMarkRead(item);
                              }}
                              className={`cursor-pointer transition ${
                                !item.isRead
                                  ? 'bg-amber-50/50 hover:bg-amber-50'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <td
                                className="py-3 px-3"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  checked={isResolved}
                                  onChange={() => handleToggleResolved(item)}
                                  aria-label={`Đánh dấu đã xử lý phản ánh ${item.id}`}
                                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                                />
                              </td>
                              <td className="py-3 px-3 font-mono">
                                <div className="font-bold text-blue-950">
                                  {item.hsCode || item.queryText || '—'}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {item.countryCode} • {item.direction || 'IMPORT'}
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                                  {ISSUE_TYPE_LABELS[item.issueType] || item.issueType}
                                </span>
                              </td>
                              <td className="py-3 px-3 max-w-md">
                                <div className="line-clamp-2 text-slate-800 font-medium">
                                  {item.description}
                                </div>
                                {!item.isRead && (
                                  <span className="inline-block mt-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                    Mới - Chưa đọc
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                {isResolved ? (
                                  <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                    Đã xử lý
                                  </span>
                                ) : (
                                  <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                    Chờ xử lý
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                                {formatDateTimeVi(item.createdAt)}
                              </td>
                              <td
                                className="py-3 px-3 text-right space-x-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleToggleResolved(item)}
                                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                                >
                                  {isResolved ? 'Mở lại' : 'Đã xử lý xong'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFeedback(item.id)}
                                  className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  Xóa
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {selectedFeedback && (
                <div className="bg-white rounded-2xl border border-blue-200 p-5 sm:p-6 shadow-xs space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-blue-950">
                        Chi tiết phản ánh — {selectedFeedback.hsCode || selectedFeedback.queryText || 'Chung'}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Gửi lúc: {formatDateTimeVi(selectedFeedback.createdAt)}
                        {selectedFeedback.contactEmail
                          ? ` • Liên hệ: ${selectedFeedback.contactEmail}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFeedback(null)}
                      className="rounded-lg px-2.5 py-1 font-semibold text-slate-500 hover:bg-slate-100"
                    >
                      Đóng
                    </button>
                  </div>
                  <p className="text-slate-800 leading-relaxed whitespace-pre-line bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                    {selectedFeedback.description}
                  </p>
                  {selectedFeedback.status === 'RESOLVED' && (
                    <p className="text-[11px] text-emerald-700 font-semibold">
                      Đã xử lý xong bởi {selectedFeedback.resolvedBy || currentUserEmail} lúc{' '}
                      {formatDateTimeVi(selectedFeedback.resolvedAt)}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {activeTab === 'member-home' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-2">
              <h2 className="text-base font-bold text-slate-900">Quản trị trang chủ thành viên</h2>
              <p className="text-xs text-slate-600">
                Duyệt nội dung hiển thị và gửi thông báo cho tài khoản thành viên.
              </p>
            </section>
          )}

          {activeTab === 'activity-logs' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-2">
              <h2 className="text-base font-bold text-slate-900">Lịch sử hoạt động</h2>
              <p className="text-xs text-slate-600">
                Theo dõi lịch sử tra cứu, chỉnh sửa dữ liệu và backlog kiểm tra.
              </p>
            </section>
          )}

          {activeTab === 'users' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Danh Sách Tài Khoản Gần Nhất
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tổng số: {formatInt(metrics.accountsTotal)} tài khoản
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => showToast('Đã đồng bộ danh sách tài khoản.')}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-900 text-xs font-bold border border-blue-200"
                >
                  Đồng bộ
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">Quyền</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3">Hết hạn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metrics.recentUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{u.email}</td>
                        <td className="py-2.5 px-3 font-mono">{u.role}</td>
                        <td className="py-2.5 px-3 font-mono">{u.status}</td>
                        <td className="py-2.5 px-3 font-mono">{formatDateVi(u.expiresAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {(activeTab === 'dashboard' || activeTab === 'traffic') && (
            <>
              <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-900 border border-blue-200 uppercase tracking-wide">
                      Dashboard Số Hóa
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      VN ➔ TQ &amp; Quốc tế
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    Dashboard Tổng Quan Hệ Thống Tra Cứu HS Code
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">
                    Theo dõi số lượng HS Code đã cập nhật, phân nhóm tài khoản và lưu lượng truy cập
                    tổng thể, theo ngày và theo tháng.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    aria-label="Chọn khoảng ngày thống kê"
                    value={dayRange}
                    onChange={(e) => setDayRange(e.target.value as '7d' | '14d' | '30d')}
                    className="bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-700"
                  >
                    <option value="7d">7 ngày gần nhất</option>
                    <option value="14d">14 ngày gần nhất</option>
                    <option value="30d">30 ngày gần nhất</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      window.location.reload();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs"
                  >
                    <span>Làm mới dữ liệu</span>
                  </button>
                </div>
              </section>

              {activeTab === 'dashboard' && (
                <>
                  <section
                    aria-label="Chỉ số cốt lõi HS Code và tài khoản"
                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                  >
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
                        {formatInt(metrics.hsTotal)}
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span>
                          Biểu thuế VN:{' '}
                          <strong className="text-slate-900 font-mono tabular-nums">
                            {formatInt(metrics.hsVnCount)}
                          </strong>
                        </span>
                        <span>
                          Biểu thuế TQ:{' '}
                          <strong className="text-slate-900 font-mono tabular-nums">
                            {formatInt(metrics.hsCnCount)}
                          </strong>
                        </span>
                        <span className="font-semibold text-emerald-700">
                          +{formatInt(metrics.hsAddedThisWeek)} mã 7 ngày qua
                        </span>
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
                        {formatInt(metrics.accountsTotal)}
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span>
                          Tỷ lệ kích hoạt (Active):{' '}
                          <strong className="text-emerald-700 font-mono tabular-nums">
                            {activeRatio}
                          </strong>
                        </span>
                        <span>
                          Đang hoạt động:{' '}
                          <strong className="text-blue-900 font-mono tabular-nums">
                            {formatInt(metrics.activeCount)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </section>

                  <section
                    aria-label="Phân loại tài khoản"
                    className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Chi Tiết Trạng Thái &amp; Quyền Hạn Tài Khoản
                        </h2>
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
                          <span className="text-xs font-bold text-emerald-950">
                            Tài khoản ACTIVE
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white">
                            ACTIVE
                          </span>
                        </div>
                        <div className="mt-2 text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
                          {formatInt(metrics.activeCount)}
                        </div>
                        <p className="text-[11px] text-emerald-900/80 mt-1">
                          Đang hoạt động &amp; tra cứu bình thường
                        </p>
                      </div>

                      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-950">
                            Tài khoản PENDING
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white">
                            PENDING
                          </span>
                        </div>
                        <div className="mt-2 text-3xl font-extrabold text-amber-700 font-mono tabular-nums">
                          {formatInt(metrics.pendingCount)}
                        </div>
                        <p className="text-[11px] text-amber-900/80 mt-1">
                          Đang chờ xác thực hoặc duyệt kích hoạt
                        </p>
                      </div>

                      <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-rose-950">
                            Tài khoản INACTIVE
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white">
                            INACTIVE
                          </span>
                        </div>
                        <div className="mt-2 text-3xl font-extrabold text-rose-700 font-mono tabular-nums">
                          {formatInt(metrics.inactiveCount)}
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
                          {formatInt(metrics.adminCount)}
                        </div>
                        <p className="text-[11px] text-blue-200 mt-1">
                          Quản trị hệ thống &amp; biên tập dữ liệu HS
                        </p>
                      </div>
                    </div>
                  </section>
                </>
              )}

              <section aria-label="Thống kê lượt truy cập website" className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      Thống Kê Lượt Truy Cập Website
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tổng số lượt truy cập tích lũy, trung bình mỗi ngày và tổng hợp từng tháng
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    Theo dõi lưu lượng truy cập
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
                      486,920
                    </div>
                    <p className="mt-3 pt-3 border-t border-blue-800 text-xs text-blue-200 flex items-center justify-between">
                      <span>Từ khi ra mắt cổng HS</span>
                      <strong className="text-white font-mono tabular-nums">142,310 khách</strong>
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
                        3,842
                      </span>
                      <span className="text-xs font-semibold text-emerald-700">lượt / ngày</span>
                    </div>
                    <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex items-center justify-between">
                      <span>Trung bình tháng 11:</span>
                      <strong className="text-slate-900 font-mono tabular-nums">
                        3,154 lượt/ngày
                      </strong>
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Lượt truy cập mỗi tháng
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        THÁNG 11/2026
                      </span>
                    </div>
                    <div className="mt-3 text-3xl sm:text-4xl font-extrabold text-emerald-700 font-mono tabular-nums">
                      94,610
                    </div>
                    <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex items-center justify-between">
                      <span>So với tháng 10/2026:</span>
                      <strong className="text-emerald-700 font-mono tabular-nums">
                        +9.5% (+8,190 lượt)
                      </strong>
                    </p>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Biểu Đồ Lượt Truy Cập Theo Ngày
                      </h3>
                      <p className="text-xs text-slate-500">{dailySeries.caption}</p>
                    </div>
                    <span className="text-[11px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      Theo ngày
                    </span>
                  </div>

                  <div className="h-64 flex items-end gap-2 pt-6 pb-2 px-1">
                    {dailySeries.items.map((item) => {
                      const heightPct = Math.max(
                        12,
                        Math.round((item.visits / maxDailyVisits) * 100)
                      );
                      return (
                        <div
                          key={item.label}
                          className="flex-1 flex flex-col items-center justify-end h-full group"
                        >
                          <span className="text-[10px] font-mono tabular-nums text-slate-500 mb-1 opacity-80 group-hover:text-blue-900 group-hover:font-bold">
                            {formatInt(item.visits)}
                          </span>
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full max-w-[32px] rounded-t-lg bg-blue-800 group-hover:bg-emerald-600 transition-all"
                            title={`${item.label}: ${formatInt(item.visits)} lượt`}
                          />
                          <span className="mt-2 text-[10px] font-mono text-slate-600">
                            {item.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Biểu Đồ Lượt Truy Cập Theo Tháng
                      </h3>
                      <p className="text-xs text-slate-500">
                        Tổng lượt truy cập từng tháng trong năm 2026
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      Theo tháng
                    </span>
                  </div>

                  <div className="h-64 flex items-end gap-3 pt-6 pb-2 px-1">
                    {MONTHLY_TRAFFIC_2026.map((m) => {
                      const heightPct = Math.max(
                        16,
                        Math.round((m.visits / maxMonthlyVisits) * 100)
                      );
                      return (
                        <div
                          key={m.month}
                          className="flex-1 flex flex-col items-center justify-end h-full group"
                        >
                          <span className="text-[10px] font-mono tabular-nums text-slate-500 mb-1">
                            {Math.round(m.visits / 1000)}k
                          </span>
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full max-w-[38px] rounded-t-lg bg-emerald-600 group-hover:bg-blue-900 transition-all"
                            title={`${m.month}: ${formatInt(m.visits)} lượt`}
                          />
                          <span className="mt-2 text-[10px] font-mono text-slate-600">
                            {m.month.slice(0, 3)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Bảng Tổng Hợp Theo Tháng
                      </h3>
                      <p className="text-xs text-slate-500">
                        So sánh lượt truy cập &amp; trung bình ngày
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      6 tháng gần nhất
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                          <th className="py-2.5 pr-3">Tháng</th>
                          <th className="py-2.5 px-3 text-right">Lượt truy cập</th>
                          <th className="py-2.5 px-3 text-right">TB/ngày</th>
                          <th className="py-2.5 pl-3 text-right">Tăng trưởng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {MONTHLY_TRAFFIC_2026.map((row) => (
                          <tr key={row.month} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-bold text-slate-900">{row.month}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-900">
                              {formatInt(row.visits)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                              {formatInt(row.dailyAvg)}
                            </td>
                            <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                              {row.delta}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Tài Khoản Mới &amp; Trạng Thái Gần Nhất
                      </h3>
                      <p className="text-xs text-slate-500">
                        Danh sách tài khoản được ghi nhận trên hệ thống
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('users')}
                      className="text-xs font-bold text-blue-800 hover:underline"
                    >
                      Quản lý tất cả →
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                          <th className="py-2.5 pr-3">Tài khoản</th>
                          <th className="py-2.5 px-3">Vai trò</th>
                          <th className="py-2.5 px-3">Trạng thái</th>
                          <th className="py-2.5 pl-3 text-right">Hiệu lực</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {metrics.recentUsers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-500">
                              Chưa có dữ liệu tài khoản.
                            </td>
                          </tr>
                        ) : (
                          metrics.recentUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-slate-50">
                              <td className="py-2.5 pr-3 font-medium text-slate-900">{u.email}</td>
                              <td className="py-2.5 px-3 font-mono text-slate-700">{u.role}</td>
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                                  {u.status}
                                </span>
                              </td>
                              <td className="py-2.5 pl-3 text-right font-mono text-slate-600">
                                {formatDateVi(u.expiresAt)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}