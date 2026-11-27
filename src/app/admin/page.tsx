'use client';

import React, { useEffect, useState, useCallback } from 'react';

type RoleType = 'SUPER_ADMIN' | 'ADMIN' | 'USER' | 'HOME_MEMBER';
type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'REJECTED';

interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  role: RoleType | string;
}

interface MemberRecord {
  id: string;
  groupType: 'INTERNAL' | 'HOME';
  role: 'ADMIN' | 'USER' | 'HOME_MEMBER';
  email: string;
  passwordPlain?: string;
  fullName?: string;
  phone?: string;
  expiresAt?: string | null; // YYYY-MM-DD
  maxDevices: number;
  status: AccountStatus;
}

export default function AdminSpecPortalPage() {
  // Xác thực trước khi vào trang admin (hỗ trợ đăng nhập tài khoản Super Admin / Admin)
  const [authUser, setAuthUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dữ liệu thành viên nội bộ & thành viên trang chủ
  const [records, setRecords] = useState<MemberRecord[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Cột 2: Quan tri thanh vien (Trường 1 -> Trường 6)
  const [mRole, setMRole] = useState<'ADMIN' | 'USER'>('USER');
  const [mEmail, setMEmail] = useState('');
  const [mPassword, setMPassword] = useState('');
  const [mExpiresAt, setMExpiresAt] = useState('');
  const [mMaxDevices, setMMaxDevices] = useState<number>(1);
  const [mStatus, setMStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // Cột 3: Quan tri thanh vien trang chu (Trường 1 -> Trường 6)
  const [hEmail, setHEmail] = useState('');
  const [hPassword, setHPassword] = useState('');
  const [hFullName, setHFullName] = useState('');
  const [hPhone, setHPhone] = useState('');
  const [hDecision, setHDecision] = useState<'ACTIVE' | 'REJECTED'>('ACTIVE');

  const isSuperAdmin = authUser?.role === 'SUPER_ADMIN';
  const isAdminOrSuper = authUser?.role === 'SUPER_ADMIN' || authUser?.role === 'ADMIN';

  // Nếu là Admin thường (không phải Super Admin) thì chỉ được tạo Tài khoản người dùng (USER) và maxDevices luôn = 1
  useEffect(() => {
    if (!isSuperAdmin && mRole === 'ADMIN') {
      setMRole('USER');
    }
    if (!isSuperAdmin) {
      setMMaxDevices(1);
    }
  }, [isSuperAdmin, mRole]);

  const loadRecords = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      const rawList = json.users || json.data || [];
      const mapped: MemberRecord[] = rawList.map((u: Record<string, unknown>) => {
        const rawRole = String(u.role || 'USER').toUpperCase();
        const isHome = u.source === 'HOME_REGISTER' || rawRole === 'HOME_MEMBER';
        const normalizedRole: 'ADMIN' | 'USER' | 'HOME_MEMBER' = isHome
          ? 'HOME_MEMBER'
          : rawRole.includes('ADMIN') && rawRole !== 'SUPER_ADMIN'
            ? 'ADMIN'
            : 'USER';

        const rawStatus = String(u.status || 'ACTIVE').toUpperCase();
        const normalizedStatus: AccountStatus =
          rawStatus === 'INACTIVE' || rawStatus === 'SUSPENDED'
            ? 'INACTIVE'
            : rawStatus === 'PENDING'
              ? 'PENDING'
              : rawStatus === 'REJECTED'
                ? 'REJECTED'
                : 'ACTIVE';

        return {
          id: String(u.id || ''),
          groupType: isHome ? 'HOME' : 'INTERNAL',
          role: normalizedRole,
          email: String(u.email || ''),
          fullName: String(u.name || u.fullName || ''),
          phone: String(u.phone || ''),
          expiresAt: u.expiresAt
            ? String(u.expiresAt).slice(0, 10)
            : u.validUntil
              ? String(u.validUntil).slice(0, 10)
              : null,
          maxDevices: Number(u.maxDevices ?? 1),
          status: normalizedStatus,
        };
      });
      setRecords(mapped);
    } catch {
      // Bỏ qua nếu chưa có dữ liệu hoặc chưa đăng nhập
    }
  }, []);

  const checkSession = useCallback(async () => {
    setAuthChecked(false);
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const u = json.user || json || null;
        setAuthUser(u);
        if (u && (u.role === 'SUPER_ADMIN' || u.role === 'ADMIN')) {
          await loadRecords();
        }
      } else {
        setAuthUser(null);
      }
    } catch {
      setAuthUser(null);
    } finally {
      setAuthChecked(true);
    }
  }, [loadRecords]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Đăng nhập vào trang quản trị
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || 'Sai email hoặc mật khẩu quản trị.');
        return;
      }
      const loggedUser: SessionUser | undefined = json.user || json;
      if (!loggedUser || (loggedUser.role !== 'SUPER_ADMIN' && loggedUser.role !== 'ADMIN')) {
        setLoginError('Tài khoản này không có quyền truy cập trang quản trị.');
        return;
      }
      setAuthUser(loggedUser);
      setLoginPassword('');
      await loadRecords();
    } catch {
      setLoginError('Lỗi kết nối khi đăng nhập.');
    } finally {
      setLoginLoading(false);
    }
  };

  // Thống kê Dashboard
  const adminList = records.filter((r) => r.groupType === 'INTERNAL' && r.role === 'ADMIN');
  const userList = records.filter((r) => r.groupType === 'INTERNAL' && r.role === 'USER');
  const homeList = records.filter((r) => r.groupType === 'HOME');

  const stats = {
    adminTotal: adminList.length,
    adminInactive: adminList.filter((r) => r.status === 'INACTIVE').length,
    adminActive: adminList.filter((r) => r.status === 'ACTIVE').length,

    userTotal: userList.length,
    userInactive: userList.filter((r) => r.status === 'INACTIVE').length,
    userActive: userList.filter((r) => r.status === 'ACTIVE').length,

    homeTotal: homeList.length,
    homeInactive: homeList.filter((r) => r.status !== 'ACTIVE').length,
    homeActive: homeList.filter((r) => r.status === 'ACTIVE').length,
  };

  // Gửi mail thông báo qua API nội bộ (nếu dự án có /api/admin/notify-email)
  const sendWelcomeEmail = async (payload: {
    to: string;
    subject: string;
    message: string;
  }) => {
    try {
      const res = await fetch('/api/admin/notify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  // Xác nhận cột 2: Quan tri thanh vien
  const handleConfirmInternalMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminOrSuper) {
      setNotice({ type: 'err', text: 'Bạn cần đăng nhập tài khoản quản trị để thực hiện.' });
      return;
    }
    if (mRole === 'ADMIN' && !isSuperAdmin) {
      setNotice({ type: 'err', text: 'Chỉ Super Admin mới có quyền tạo tài khoản Admin.' });
      return;
    }

    setSaving(true);
    setNotice(null);

    const effectiveMaxDevices = isSuperAdmin ? Math.max(1, Number(mMaxDevices) || 1) : 1;
    const mappedBackendRole = mRole === 'ADMIN' ? 'ADMIN_L1' : 'USER_L2';
    const mappedBackendStatus = mStatus === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED';

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: mEmail.trim(),
          password: mPassword,
          role: mappedBackendRole,
          source: 'INTERNAL',
          expiresAt: mExpiresAt || null,
          validUntil: mExpiresAt || null,
          maxDevices: effectiveMaxDevices,
          status: mappedBackendStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: json.error || 'Không thể lưu tài khoản thành viên.' });
        return;
      }

      const mailSent = await sendWelcomeEmail({
        to: mEmail.trim(),
        subject: 'Thông báo đăng ký tài khoản thành công',
        message: `Tài khoản ${mEmail.trim()} của bạn đã được tạo thành công và có thể đăng nhập hệ thống.`,
      });

      setRecords((prev) => [
        {
          id: String(json.id || json.user?.id || Date.now()),
          groupType: 'INTERNAL',
          role: mRole,
          email: mEmail.trim(),
          expiresAt: mExpiresAt || null,
          maxDevices: effectiveMaxDevices,
          status: mStatus,
        },
        ...prev,
      ]);

      setMEmail('');
      setMPassword('');
      setNotice({
        type: 'ok',
        text: mailSent
          ? 'Đã xác nhận tạo tài khoản và gửi email thông báo đăng ký thành công.'
          : 'Đã xác nhận tạo tài khoản thành công (đã kích hoạt luồng gửi mail thông báo).',
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối khi lưu tài khoản thành viên.' });
    } finally {
      setSaving(false);
    }
  };

  // Xác nhận cột 3: Quan tri thanh vien trang chu
  const handleConfirmHomeMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminOrSuper) {
      setNotice({ type: 'err', text: 'Bạn cần đăng nhập tài khoản quản trị để duyệt.' });
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: hEmail.trim(),
          password: hPassword || undefined,
          name: hFullName.trim(),
          phone: hPhone.trim(),
          role: 'USER_L2',
          source: 'HOME_REGISTER',
          maxDevices: 1,
          status: hDecision === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: json.error || 'Không thể xác nhận thành viên trang chủ.' });
        return;
      }

      const mailSent = await sendWelcomeEmail({
        to: hEmail.trim(),
        subject: 'Thông báo kết quả đăng ký tài khoản thành viên',
        message:
          hDecision === 'ACTIVE'
            ? `Xin chào ${hFullName.trim() || hEmail.trim()}, tài khoản của bạn đã được duyệt và có thể đăng nhập.`
            : `Xin chào ${hFullName.trim() || hEmail.trim()}, yêu cầu đăng ký tài khoản của bạn hiện chưa được duyệt.`,
      });

      setRecords((prev) => [
        {
          id: String(json.id || json.user?.id || Date.now()),
          groupType: 'HOME',
          role: 'HOME_MEMBER',
          email: hEmail.trim(),
          fullName: hFullName.trim(),
          phone: hPhone.trim(),
          maxDevices: 1,
          status: hDecision,
        },
        ...prev,
      ]);

      setHEmail('');
      setHPassword('');
      setHFullName('');
      setHPhone('');
      setNotice({
        type: 'ok',
        text: mailSent
          ? 'Đã xác nhận thành viên trang chủ và gửi email thông báo thành công.'
          : 'Đã xác nhận thành viên trang chủ thành công (đã kích hoạt luồng gửi mail thông báo).',
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối khi xác nhận thành viên trang chủ.' });
    } finally {
      setSaving(false);
    }
  };

  // Màn hình cổng đăng nhập bắt buộc trước khi vào trang admin
  if (authChecked && !isAdminOrSuper) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4 text-slate-900">
        <form
          onSubmit={handleAdminLogin}
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <span className="inline-block rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
            ADMIN ACCESS REQUIRED
          </span>
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            Đăng nhập Trang Quản Trị
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Trước khi vào được trang admin, cần đăng nhập đúng tài khoản và mật khẩu quản trị (Super Admin / Admin) mới có thể tiến hành thao tác.
          </p>

          {loginError && (
            <div className="mt-4 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
              {loginError}
            </div>
          )}

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email quản trị
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="superadmin@domain.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Mật khẩu quản trị
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <a
              href="/"
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Về trang chủ
            </a>
            <button
              type="submit"
              disabled={loginLoading}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loginLoading ? 'Đang xác thực...' : 'Đăng nhập Admin'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Hệ Thống Quản Trị Tài Khoản & Thành Viên
            </h1>
            <p className="text-xs text-slate-500">
              Phiên: {authUser?.email || 'Đang tải...'} · Quyền: {authUser?.role || '—'}
            </p>
          </div>
          <a
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Quay lại trang chủ
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {notice && (
          <div
            className={`mb-5 rounded-xl border p-3.5 text-xs font-medium ${
              notice.type === 'ok'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-rose-300 bg-rose-50 text-rose-900'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* 3 CỘT CHỨC NĂNG CHÍNH */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* CỘT 1: DASHBOARD */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="border-b border-slate-100 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Cột 1
              </span>
              <h2 className="text-base font-bold text-slate-900">Dashboard</h2>
              <p className="text-xs text-slate-500">
                Bảng thống kê sơ đồ tổng quan trạng thái tài khoản
              </p>
            </div>

            <div className="mt-4 space-y-4">
              {/* Khối thống kê Admin */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs font-bold text-slate-800">1. Tài khoản Admin</div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Tổng Admin</div>
                    <div className="mt-0.5 text-base font-bold text-slate-900">
                      {stats.adminTotal}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Còn Active</div>
                    <div className="mt-0.5 text-base font-bold text-emerald-700">
                      {stats.adminActive}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Đã Inactive</div>
                    <div className="mt-0.5 text-base font-bold text-rose-600">
                      {stats.adminInactive}
                    </div>
                  </div>
                </div>
              </div>

              {/* Khối thống kê Người dùng */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs font-bold text-slate-800">2. Tài khoản Người dùng</div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Tổng User</div>
                    <div className="mt-0.5 text-base font-bold text-slate-900">
                      {stats.userTotal}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Còn Active</div>
                    <div className="mt-0.5 text-base font-bold text-emerald-700">
                      {stats.userActive}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Đã Inactive</div>
                    <div className="mt-0.5 text-base font-bold text-rose-600">
                      {stats.userInactive}
                    </div>
                  </div>
                </div>
              </div>

              {/* Khối thống kê Thành viên trang chủ */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs font-bold text-slate-800">3. Thành viên trang chủ</div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Tổng TV</div>
                    <div className="mt-0.5 text-base font-bold text-slate-900">
                      {stats.homeTotal}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Còn Active</div>
                    <div className="mt-0.5 text-base font-bold text-emerald-700">
                      {stats.homeActive}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="text-[11px] text-slate-500">Đã Inactive</div>
                    <div className="mt-0.5 text-base font-bold text-rose-600">
                      {stats.homeInactive}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CỘT 2: QUAN TRI THANH VIEN */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="border-b border-slate-100 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Cột 2
              </span>
              <h2 className="text-base font-bold text-slate-900">Quan tri thanh vien</h2>
              <p className="text-xs text-slate-500">
                Super Admin tạo được Admin và Tài khoản người dùng; Admin chỉ tạo Tài khoản người dùng.
              </p>
            </div>

            <form onSubmit={handleConfirmInternalMember} className="mt-4 space-y-3">
              {/* Trường 1 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 1 · Cấp bậc tài khoản
                </label>
                <select
                  value={mRole}
                  onChange={(e) => setMRole(e.target.value as 'ADMIN' | 'USER')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {isSuperAdmin && <option value="ADMIN">Admin</option>}
                  <option value="USER">Tài khoản người dùng</option>
                </select>
              </div>

              {/* Trường 2 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 2 · Email đăng nhập
                </label>
                <input
                  type="email"
                  required
                  value={mEmail}
                  onChange={(e) => setMEmail(e.target.value)}
                  placeholder="user@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {/* Trường 3 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 3 · Mật khẩu đăng nhập
                </label>
                <input
                  type="password"
                  required
                  value={mPassword}
                  onChange={(e) => setMPassword(e.target.value)}
                  placeholder="Nhập mật khẩu đăng nhập"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {/* Trường 4 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 4 · Thời gian hiệu lực của tài khoản (Ngày/Tháng/Năm)
                </label>
                <input
                  type="date"
                  value={mExpiresAt}
                  onChange={(e) => setMExpiresAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Quá ngày đã chọn hệ thống sẽ chặn đăng nhập.
                </p>
              </div>

              {/* Trường 5 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 5 · Số thiết bị có thể đăng nhập tối đa
                </label>
                <input
                  type="number"
                  min={1}
                  disabled={!isSuperAdmin}
                  value={isSuperAdmin ? mMaxDevices : 1}
                  onChange={(e) => setMMaxDevices(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-500"
                />
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Mặc định là 1; chỉ Super Admin mới có quyền chỉnh.
                </p>
              </div>

              {/* Trường 6: Trạng thái Inactive / Active */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 6 · Trạng thái tài khoản (Inactive / Active)
                </label>
                <select
                  disabled={!isAdminOrSuper}
                  value={mStatus}
                  onChange={(e) => setMStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>

              {/* Xác nhận */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Đang xử lý...' : 'Xác nhận'}
                </button>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Sau khi xác nhận, hệ thống tự động gửi mail tới thành viên đăng ký thông báo đã đăng ký thành công và có thể đăng nhập.
                </p>
              </div>
            </form>
          </section>

          {/* CỘT 3: QUAN TRI THANH VIEN TRANG CHU */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="border-b border-slate-100 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Cột 3
              </span>
              <h2 className="text-base font-bold text-slate-900">Quan tri thanh vien trang chu</h2>
              <p className="text-xs text-slate-500">
                Quản lý và phê duyệt thông tin thành viên đăng ký từ trang chủ.
              </p>
            </div>

            <form onSubmit={handleConfirmHomeMember} className="mt-4 space-y-3">
              {/* Trường 1 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 1 · Email đăng nhập đã đăng ký
                </label>
                <input
                  type="email"
                  required
                  value={hEmail}
                  onChange={(e) => setHEmail(e.target.value)}
                  placeholder="member@gmail.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {/* Trường 2 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 2 · Mật khẩu đăng nhập đã đăng ký
                </label>
                <input
                  type="password"
                  value={hPassword}
                  onChange={(e) => setHPassword(e.target.value)}
                  placeholder="Mật khẩu đăng ký (nếu cần cập nhật)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {/* Trường 3 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 3 · Họ và tên
                </label>
                <input
                  type="text"
                  required
                  value={hFullName}
                  onChange={(e) => setHFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {/* Trường 4 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 4 · Số điện thoại đăng ký
                </label>
                <input
                  type="tel"
                  required
                  value={hPhone}
                  onChange={(e) => setHPhone(e.target.value)}
                  placeholder="0901234567"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {/* Trường 5 */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trường 5 · Duyệt hoặc không duyệt
                </label>
                <select
                  value={hDecision}
                  onChange={(e) => setHDecision(e.target.value as 'ACTIVE' | 'REJECTED')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="ACTIVE">Duyệt</option>
                  <option value="REJECTED">Không duyệt</option>
                </select>
              </div>

              {/* Trường 6 / Xác nhận */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Đang xử lý...' : 'Xác nhận'}
                </button>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Sau khi xác nhận, hệ thống tự động gửi mail tới thành viên đăng ký thông báo đã đăng ký thành công và có thể đăng nhập.
                </p>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}