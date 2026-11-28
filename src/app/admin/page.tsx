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

  // Left sidebar active tab
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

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
    const members = users.filter((u) => u.role === 'USER_L2');
    const pendingAll = users.filter((u) => u.status === 'PENDING').length;
    const activeAll = users.filter((u) => u.status === 'ACTIVE').length;
    return {
      totalAll: users.length,
      pendingAll,
      activeAll,
      adminCount: admins.length,
      memberCount: members.length,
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

  function renderStatusBadge(st: string) {
    if (st === 'ACTIVE') {
      return (
        <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700">
          ACTIVE
        </span>
      );
    }
    if (st === 'PENDING') {
      return (
        <span className="inline-block px-2 py-0.5 rounded text-xs font-semibold bg-sky-100 text-sky-800">
          PENDING (Chờ duyệt)
        </span>
      );
    }
    return (
      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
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
          className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4"
        >
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Đăng nhập Admin Portal</h1>
            <p className="text-sm text-slate-500 mt-1">
              Dành cho Super Admin và Admin quản trị hệ thống tra cứu thuế.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={loginLoading}
            className="w-full rounded-lg bg-slate-900 text-white py-2.5 text-sm font-medium hover:bg-slate-800 disabled:opacity-60"
          >
            {loginLoading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; desc: string; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', desc: 'Tổng quan & chỉ số' },
    {
      id: 'hs_template',
      label: 'HS Code & Template',
      desc: 'Cập nhật HS Code',
    },
    {
      id: 'report',
      label: 'Báo cáo HS Code',
      desc: 'Chi tiết & bộ lọc dữ liệu',
    },
    { id: 'members', label: 'Quản trị thành viên', desc: 'Tài khoản & ngày hết hạn' },
    {
      id: 'home_members',
      label: 'Quản trị trang chủ thành viên',
      desc: 'Duyệt & gửi thông báo',
      badge: stats.pendingAll > 0 ? stats.pendingAll : undefined,
    },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* BÊN TRÁI: Thanh điều hướng chính */}
      <aside className="w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between">
        <div>
          <div className="p-4 border-b border-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Admin Workspace
            </p>
            <h1 className="text-base font-bold text-slate-900 mt-0.5">HS Tax Portal</h1>
            <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
              <p className="text-xs font-medium text-slate-800 truncate">{currentUser.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 text-[11px] font-semibold rounded bg-slate-900 text-white">
                {currentUser.role}
              </span>
            </div>
          </div>

          <nav className="p-3 space-y-1.5">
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
                    if (item.id === 'dashboard') {
                      void loadHsCodeCount();
                    }
                  }}
                  className={`w-full text-left rounded-lg px-3 py-2.5 transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{item.label}</span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`px-1.5 py-0.5 text-[11px] font-bold rounded-full ${
                          active ? 'bg-sky-400 text-slate-950' : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {item.desc}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-slate-200 space-y-1.5">
          <a
            href="/"
            className="block w-full text-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Đăng xuất phiên
          </button>
        </div>
      </aside>

      {/* BÊN PHẢI: Toàn bộ nội dung chi tiết */}
      <main className="flex-1 min-w-0 p-6 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {navItems.find((n) => n.id === activeTab)?.desc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadUsers();
              void loadHsCodeCount();
            }}
            disabled={loadingUsers}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loadingUsers ? 'Đang tải...' : 'Làm mới dữ liệu'}
          </button>
        </header>

        {bannerMsg && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
            {bannerMsg}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <section className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Tổng HS Code đã cập nhật</p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">{totalHsCodes}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Tổng tài khoản</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{stats.totalAll}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Đang hoạt động (ACTIVE)</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.activeAll}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Chờ duyệt (PENDING)</p>
                <p className="text-2xl font-bold text-sky-600 mt-1">{stats.pendingAll}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Admin / Thành viên</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {stats.adminCount} / {stats.memberCount}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Danh sách tài khoản gần nhất
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-4">Email</th>
                      <th className="py-2.5 pr-4">Họ tên</th>
                      <th className="py-2.5 pr-4">Vai trò</th>
                      <th className="py-2.5 pr-4">Trạng thái</th>
                      <th className="py-2.5 pr-4">Hết hạn</th>
                      <th className="py-2.5">Thiết bị tối đa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.slice(0, 8).map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">{u.email}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{u.fullName || '—'}</td>
                        <td className="py-2.5 pr-4 text-slate-700">{u.role}</td>
                        <td className="py-2.5 pr-4">{renderStatusBadge(u.status)}</td>
                        <td className="py-2.5 pr-4 text-slate-700">
                          {formatDateDisplay(u.validUntil)}
                        </td>
                        <td className="py-2.5 text-slate-700">{u.maxDevices ?? 1}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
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
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5"
            >
              <h3 className="text-sm font-semibold text-slate-900">
                Tạo hoặc cập nhật tài khoản thành viên
              </h3>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Họ tên</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vai trò</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'ADMIN_L1' | 'USER_L2')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingMember}
                className="w-full rounded-lg bg-slate-900 text-white py-2.5 text-sm font-medium hover:bg-slate-800 disabled:opacity-60"
              >
                {submittingMember ? 'Đang lưu...' : 'Lưu tài khoản'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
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
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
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
                className="w-full sm:w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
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
                        ? 'bg-slate-900 text-white border-slate-900'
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
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Họ tên</th>
                    <th className="py-2.5 pr-4">Hết hạn</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    <th className="py-2.5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {homeMembers.map((u) => (
                    <tr
                      key={u.id}
                      className={u.status === 'PENDING' ? 'bg-sky-50/40' : undefined}
                    >
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{u.email}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{u.fullName || '—'}</td>
                      <td className="py-2.5 pr-4 text-slate-700">
                        {formatDateDisplay(u.validUntil)}
                      </td>
                      <td className="py-2.5 pr-4">{renderStatusBadge(u.status)}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={notifyingId === u.id}
                          onClick={() => handleApproveAndNotify(u)}
                          className="rounded-lg bg-slate-900 text-white px-3 py-1.5 text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
                        >
                          {notifyingId === u.id ? 'Đang xử lý...' : 'Duyệt & gửi thông báo'}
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
  );
}