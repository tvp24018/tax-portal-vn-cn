'use client';

import React, { useMemo, useState } from 'react';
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

interface AdminDashboardWorkspaceProps {
  currentUserEmail: string;
  currentUserRole: string;
  metrics: AdminDashboardMetrics;
}

type AdminTabKey = 'dashboard' | 'hs-template' | 'hs-report' | 'users' | 'traffic';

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

function formatInt(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

function formatDateVi(iso: string | null): string {
  if (!iso) return 'Không giới hạn';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN');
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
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
      key: 'traffic',
      title: 'Phân tích lượt truy cập',
      subtitle: 'Tổng lượt, theo ngày & theo tháng',
    },
  ];

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
      {/* Thanh thông báo nổi */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-blue-950 text-white border border-blue-700 rounded-xl px-4 py-3 shadow-xl flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
          <span className="text-xs font-medium leading-relaxed">{toastMsg}</span>
        </div>
      )}

      {/* Thanh điều hướng trên cùng (Mobile & Tablet) */}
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

      {/* Lớp nền mờ khi mở sidebar trên màn hình nhỏ */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}

      {/* Khung bố cục chính */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1440px] w-full mx-auto">
        {/* Sidebar bên trái */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-72 shrink-0 bg-blue-950 text-white flex flex-col justify-between transform transition-transform duration-200 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="p-5 space-y-6">
            {/* Thương hiệu */}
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

            {/* Thông tin tài khoản quản trị đang đăng nhập */}
            <div className="rounded-xl bg-blue-900/70 border border-blue-800 p-3.5">
              <div className="text-xs font-semibold text-white truncate">{currentUserEmail}</div>
              <div className="mt-2 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-400 text-blue-950 uppercase tracking-wider">
                  {currentUserRole}
                </span>
                <span className="text-[11px] text-emerald-300 font-medium">● Trực tuyến</span>
              </div>
            </div>

            {/* Danh sách điều hướng */}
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
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl transition flex items-center justify-between ${
                      isActive
                        ? 'bg-blue-700 text-white'
                        : 'text-blue-200 hover:bg-blue-900 hover:text-white'
                    }`}
                  >
                    <div>
                      <div className={`text-xs ${isActive ? 'font-bold' : 'font-semibold'}`}>
                        {item.title}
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

          {/* Chân sidebar */}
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

        {/* Nội dung chính */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {(activeTab === 'dashboard' || activeTab === 'traffic') && (
            <>
              {/* Tiêu đề Dashboard & Bộ điều khiển thời gian */}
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

              {/* Hàng 1: Tổng HS Code đã cập nhật & Tổng tài khoản đã tạo */}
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

                  {/* Hàng 2: 4 nhóm tài khoản */}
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

              {/* Hàng 3: 3 thẻ trọng tâm về Lượt truy cập */}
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

              {/* Hàng 4: Biểu đồ Theo Ngày & Theo Tháng */}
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

              {/* Hàng 5: Bảng chi tiết tháng & Danh sách tài khoản gần nhất */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">
                      Chi Tiết Lượt Truy Cập Mỗi Tháng
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      Năm 2026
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
                        {MONTHLY_TRAFFIC_2026.map((row) => (
                          <tr key={row.month} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {row.month}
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
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">
                      Danh Sách Tài Khoản Gần Nhất
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('users');
                        showToast('Đang mở danh sách quản trị thành viên.');
                      }}
                      className="text-[11px] font-semibold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full hover:bg-blue-100"
                    >
                      Xem tất cả
                    </button>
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
                        {metrics.recentUsers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-500">
                              Chưa có dữ liệu tài khoản.
                            </td>
                          </tr>
                        ) : (
                          metrics.recentUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3 font-medium text-slate-900">{u.email}</td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] font-bold text-blue-900">
                                {u.role}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    u.status === 'ACTIVE'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : u.status === 'PENDING'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {u.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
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

          {activeTab === 'hs-template' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
              <AdminHsTemplateManager />
            </section>
          )}

          {activeTab === 'hs-report' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
              <AdminHsReportTab />
            </section>
          )}

          {activeTab === 'users' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Quản Trị Thành Viên ({formatInt(metrics.accountsTotal)} tài khoản)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Danh sách tài khoản mới nhất trong hệ thống
                  </p>
                </div>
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
                    {metrics.recentUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-medium text-slate-900">{u.email}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] font-bold text-blue-900">
                          {u.role}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : u.status === 'PENDING'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {formatDateVi(u.expiresAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}