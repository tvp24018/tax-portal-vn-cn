'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isValidEmail } from '@/lib/email-validator';
import AdminHsTemplateManager from '@/components/AdminHsTemplateManager';
import AdminHsReportTab from '@/components/AdminHsReportTab';

type AdminTab = 'dashboard' | 'hs_template' | 'report' | 'members' | 'home_members';
type HomeStatusFilter = 'ALL' | 'PENDING' | 'ACTIVE' | 'SUSPENDED';

interface UserRecord {
  id: string;
  email: string;
  fullName?: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN_L1' | 'USER_L2' | string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | string;
  validUntil?: string | null;
  maxDevices?: number | null;
  createdAt?: string;
}

interface SessionUser {
  id: string;
  email: string;
  fullName?: string | null;
  role: string;
  status: string;
}

const DAILY_TRAFFIC_SERIES: Record<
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

function formatInt(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

function formatDateDisplay(iso?: string | null): string {
  if (!iso) return 'Không giới hạn';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN');
}

export default function AdminPortalPage() {
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Left sidebar & mobile menu state
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dayRange, setDayRange] = useState<'7d' | '14d' | '30d'>('14d');

  // Users & HS Code summary state
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [totalHsCodes, setTotalHsCodes] = useState<number>(0);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Form state for "Quản trị thành viên"
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'ADMIN_L1' | 'USER_L2'>('USER_L2');
  const [status, setStatus] = useState<'ACTIVE' | 'SUSPENDED'>('ACTIVE');
  const [validUntil, setValidUntil] = useState('');
  const [maxDevices, setMaxDevices] = useState<number>(1);
  const [submittingMember, setSubmittingMember] = useState(false);

  // Filter for "Quản trị trang chủ thành viên"
  const [homeSearch, setHomeSearch] = useState('');
  const [homeStatusFilter, setHomeStatusFilter] = useState<HomeStatusFilter>('ALL');
  const [notifyingId, setNotifyingId] = useState<string | null>(null);

  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  useEffect(() => {
    if (!isSuperAdmin) {
      setMaxDevices(1);
    }
  }, [isSuperAdmin]);

  const loadHsCodeCount = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/hs-codes?limit=1', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && typeof data.totalSystemHsCodes === 'number') {
        setTotalHsCodes(data.totalSystemHsCodes);
      }
    } catch {
      // Ignore count fetch error
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setCurrentUser(null);
        } else {
          setErrorMsg(data.error || 'Không tải được danh sách người dùng.');
        }
        return;
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
      await loadHsCodeCount();
    } catch {
      setErrorMsg('Lỗi kết nối khi tải danh sách tài khoản.');
    } finally {
      setLoadingUsers(false);
    }
  }, [loadHsCodeCount]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          const u = data.user || data;
          if (active && u && (u.role === 'SUPER_ADMIN' || u.role === 'ADMIN_L1')) {
            setCurrentUser(u);
            await Promise.all([loadUsers(), loadHsCodeCount()]);
          }
        }
      } catch {
        // Fallback to login screen
      } finally {
        if (active) setAuthChecking(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [loadUsers, loadHsCodeCount]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');

    const trimmedEmail = loginEmail.trim();
    if (!isValidEmail(trimmedEmail)) {
      setLoginError('Email không đúng cú pháp. Vui lòng nhập đúng định dạng (ví dụ: ten@domain.com).');
      return;
    }

    setLoginLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Đăng nhập thất bại.');
        return;
      }
      const loggedUser = data.user;
      if (loggedUser?.role !== 'SUPER_ADMIN' && loggedUser?.role !== 'ADMIN_L1') {
        setLoginError('Tài khoản này không có quyền truy cập trang quản trị.');
        return;
      }
      setCurrentUser(loggedUser);
      setLoginPassword('');
      await Promise.all([loadUsers(), loadHsCodeCount()]);
    } catch {
      setLoginError('Có lỗi kết nối khi đăng nhập.');
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleCreateOrUpdateMember(e: React.FormEvent) {
    e.preventDefault();
    setBannerMsg('');
    setErrorMsg('');

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMsg('Email không đúng cú pháp. Không thể lưu tài khoản.');
      return;
    }

    setSubmittingMember(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim() || undefined,
          email: trimmedEmail,
          password: password || undefined,
          role,
          status,
          validUntil: validUntil || null,
          maxDevices: isSuperAdmin ? Number(maxDevices) || 1 : 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu tài khoản.');
        return;
      }
      setBannerMsg(`Đã lưu tài khoản ${trimmedEmail} thành công.`);
      setFullName('');
      setEmail('');
      setPassword('');
      setValidUntil('');
      if (!isSuperAdmin) setMaxDevices(1);
      await loadUsers();
    } catch {
      setErrorMsg('Lỗi mạng khi lưu tài khoản.');
    } finally {
      setSubmittingMember(false);
    }
  }

  async function handleToggleStatus(target: UserRecord) {
    setBannerMsg('');
    setErrorMsg('');
    const nextStatus = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: target.email,
          fullName: target.fullName || undefined,
          role: target.role,
          status: nextStatus,
          validUntil: target.validUntil || null,
          maxDevices: isSuperAdmin ? target.maxDevices || 1 : 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không cập nhật được trạng thái.');
        return;
      }
      setBannerMsg(`Đã chuyển trạng thái ${target.email} sang ${nextStatus}.`);
      await loadUsers();
    } catch {
      setErrorMsg('Lỗi khi cập nhật trạng thái.');
    }
  }

  async function handleApproveAndNotify(target: UserRecord) {
    setBannerMsg('');
    setErrorMsg('');
    setNotifyingId(target.id);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: target.email,
          fullName: target.fullName || undefined,
          role: target.role || 'USER_L2',
          status: 'ACTIVE',
          validUntil: target.validUntil || null,
          maxDevices: isSuperAdmin ? target.maxDevices || 1 : 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể duyệt tài khoản.');
        return;
      }

      await fetch('/api/admin/notify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: target.email,
          subject: 'Tài khoản tra cứu thuế HS Code đã được kích hoạt',
          message: `Xin chào ${target.fullName || target.email}, tài khoản của bạn đã được phê duyệt và kích hoạt.`,
        }),
      });

      setBannerMsg(`Đã duyệt kích hoạt và gửi thông báo cho ${target.email}.`);
      await loadUsers();
    } catch {
      setErrorMsg('Lỗi khi duyệt thành viên trang chủ.');
    } finally {
      setNotifyingId(null);
    }
  }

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

  const homeMembers = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();
    const filtered = users.filter((u) => {
      if (homeStatusFilter !== 'ALL' && u.status !== homeStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.fullName || '').toLowerCase().includes(q) ||
        u.status.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const aPending = a.status === 'PENDING' ? 0 : 1;
      const bPending = b.status === 'PENDING' ? 0 : 1;
      return aPending - bPending;
    });
  }, [users, homeSearch, homeStatusFilter]);

  const dailySeries = DAILY_TRAFFIC_SERIES[dayRange];
  const maxDailyVisits = useMemo(
    () => Math.max(...dailySeries.items.map((d) => d.visits), 1),
    [dailySeries]
  );
  const maxMonthlyVisits = useMemo(
    () => Math.max(...MONTHLY_TRAFFIC_2026.map((m) => m.visits), 1),
    []
  );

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

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Đang kiểm tra phiên đăng nhập quản trị...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <form
          onSubmit={handleLogin}
          noValidate
          className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <div>
            <h1 className="text-xl font-bold text-slate-900">Đăng nhập Admin Portal</h1>
            <p className="text-sm text-slate-500 mt-1">
              Dành cho Super Admin và Admin quản trị hệ thống tra cứu thuế.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {loginError}
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="tvp24018@gmail.com"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700">Mật khẩu</label>
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <button
            type="submit"
            disabled={loginLoading}
            className="w-full rounded-xl bg-blue-950 text-white py-2.5 text-sm font-semibold hover:bg-blue-900 disabled:opacity-60"
          >
            {loginLoading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; desc: string; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', desc: 'Tổng quan, tài khoản & lượt truy cập' },
    { id: 'hs_template', label: 'HS Code & Template', desc: 'Cập nhật danh mục VN & Trung Quốc' },
    { id: 'report', label: 'Báo cáo HS Code', desc: 'Chi tiết & bộ lọc dữ liệu xuất khẩu' },
    { id: 'members', label: 'Quản trị thành viên', desc: 'Trạng thái tài khoản & quyền hạn' },
    {
      id: 'home_members',
      label: 'Quản trị trang chủ thành viên',
      desc: 'Duyệt & gửi thông báo',
      badge: stats.pendingAll > 0 ? stats.pendingAll : undefined,
    },
  ];

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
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

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}

      <div className="flex-1 flex flex-col lg:flex-row max-w-[1440px] w-full mx-auto">
        {/* Sidebar bên trái */}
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
              <div className="text-xs font-semibold text-white truncate">{currentUser.email}</div>
              <div className="mt-2 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-400 text-blue-950 uppercase tracking-wider">
                  {currentUser.role}
                </span>
                <span className="text-[11px] text-emerald-300 font-medium">● Trực tuyến</span>
              </div>
            </div>

            <nav className="space-y-1.5" aria-label="Điều hướng quản trị">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setBannerMsg('');
                      setErrorMsg('');
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                      if (item.id === 'dashboard') {
                        void loadHsCodeCount();
                      }
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl transition flex items-center justify-between ${
                      active
                        ? 'bg-blue-700 text-white'
                        : 'text-blue-200 hover:bg-blue-900 hover:text-white'
                    }`}
                  >
                    <div>
                      <div className={`text-xs ${active ? 'font-bold' : 'font-semibold'}`}>
                        {item.label}
                      </div>
                      <div className={`text-[11px] ${active ? 'text-blue-100' : 'text-blue-300/80'}`}>
                        {item.desc}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {typeof item.badge === 'number' && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-400 text-blue-950">
                          {item.badge}
                        </span>
                      )}
                      {active && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
                    </div>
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
              onClick={() => {
                document.cookie = 'tax_portal_session=; Max-Age=0; path=/';
                document.cookie = 'vn_cn_tax_session=; Max-Age=0; path=/';
                setCurrentUser(null);
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-blue-800 hover:bg-red-950/60 hover:border-red-700 text-xs font-semibold text-blue-200 hover:text-red-200 transition"
            >
              Đăng xuất phiên
            </button>
          </div>
        </aside>

        {/* Nội dung chính */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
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
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {navItems.find((n) => n.id === activeTab)?.desc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeTab === 'dashboard' && (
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
              )}

              <button
                type="button"
                onClick={() => {
                  void loadUsers();
                  void loadHsCodeCount();
                }}
                disabled={loadingUsers}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs disabled:opacity-50"
              >
                <span>{loadingUsers ? 'Đang tải...' : 'Làm mới dữ liệu'}</span>
              </button>
            </div>
          </section>

          {bannerMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
              {bannerMsg}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Hàng 1: Tổng HS Code đã cập nhật & Tổng tài khoản đã tạo */}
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
                      onClick={() => setActiveTab('hs_template')}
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

              {/* Hàng 2: 4 nhóm tài khoản */}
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

              {/* Hàng 3: 3 thẻ trọng tâm về Lượt truy cập */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      Thống Kê Lượt Truy Cập Website
                    </h3>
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
                          <span className="text-[10px] font-mono tabular-nums text-slate-500 mb-1">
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
          )}

          {activeTab === 'hs_template' && (
            <div
              onMouseUp={() => {
                void loadHsCodeCount();
              }}
            >
              <AdminHsTemplateManager />
            </div>
          )}

          {activeTab === 'report' && <AdminHsReportTab onTotalCountChange={setTotalHsCodes} />}

          {activeTab === 'members' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <form
                onSubmit={handleCreateOrUpdateMember}
                noValidate
                className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
              >
                <h3 className="text-sm font-bold text-slate-900">
                  Tạo hoặc cập nhật tài khoản thành viên
                </h3>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Họ tên</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="member@company.com"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mật khẩu (để trống nếu cập nhật tài khoản cũ)
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Vai trò</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'ADMIN_L1' | 'USER_L2')}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="USER_L2">USER_L2 (Người dùng)</option>
                      {isSuperAdmin && <option value="ADMIN_L1">ADMIN_L1 (Admin)</option>}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Trạng thái
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'SUSPENDED')}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hiệu lực đến ngày
                    </label>
                    <input
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Số thiết bị tối đa
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      disabled={!isSuperAdmin}
                      value={isSuperAdmin ? maxDevices : 1}
                      onChange={(e) => setMaxDevices(Number(e.target.value) || 1)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingMember}
                  className="w-full rounded-xl bg-blue-950 text-white py-2.5 text-sm font-semibold hover:bg-blue-900 disabled:opacity-60"
                >
                  {submittingMember ? 'Đang lưu...' : 'Lưu tài khoản'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 overflow-x-auto shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Quản lý danh sách thành viên ({users.length})
                </h3>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-3">Tài khoản</th>
                      <th className="py-2.5 pr-3">Role</th>
                      <th className="py-2.5 pr-3">Hết hạn</th>
                      <th className="py-2.5 pr-3">Thiết bị</th>
                      <th className="py-2.5 pr-3">Trạng thái</th>
                      <th className="py-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-slate-900">{u.email}</div>
                          <div className="text-xs text-slate-500">{u.fullName || 'Chưa đặt tên'}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-xs font-medium text-slate-700">{u.role}</td>
                        <td className="py-2.5 pr-3 text-xs text-slate-700">
                          {formatDateDisplay(u.validUntil)}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-slate-700">{u.maxDevices ?? 1}</td>
                        <td className="py-2.5 pr-3">{renderStatusBadge(u.status)}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {u.status === 'ACTIVE' ? 'Khóa' : 'Kích hoạt'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'home_members' && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Phê duyệt &amp; thông báo thành viên đăng ký trang chủ
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hồ sơ chờ duyệt (PENDING) được ưu tiên hiển thị lên đầu để kiểm tra và kích hoạt.
                  </p>
                </div>
                <input
                  type="text"
                  value={homeSearch}
                  onChange={(e) => setHomeSearch(e.target.value)}
                  placeholder="Tìm theo email hoặc tên..."
                  className="w-full sm:w-64 rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {(['ALL', 'PENDING', 'ACTIVE', 'SUSPENDED'] as HomeStatusFilter[]).map((st) => {
                  const selected = homeStatusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setHomeStatusFilter(st)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                        selected
                          ? 'bg-blue-950 text-white border-blue-950'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-4">Thành viên</th>
                      <th className="py-2.5 pr-4">Vai trò</th>
                      <th className="py-2.5 pr-4">Trạng thái</th>
                      <th className="py-2.5 pr-4">Hết hạn</th>
                      <th className="py-2.5 text-right">Phê duyệt &amp; Gửi thông báo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {homeMembers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-slate-900">{u.email}</div>
                          <div className="text-xs text-slate-500">{u.fullName || 'Chưa đặt tên'}</div>
                        </td>
                        <td className="py-2.5 pr-4 text-xs font-medium text-slate-700">{u.role}</td>
                        <td className="py-2.5 pr-4">{renderStatusBadge(u.status)}</td>
                        <td className="py-2.5 pr-4 text-xs text-slate-700">
                          {formatDateDisplay(u.validUntil)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            disabled={notifyingId === u.id}
                            onClick={() => handleApproveAndNotify(u)}
                            className="rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {notifyingId === u.id
                              ? 'Đang xử lý...'
                              : 'Duyệt & gửi thông báo'}
                          </button>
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