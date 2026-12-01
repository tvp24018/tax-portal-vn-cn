'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isValidEmail } from '@/lib/email-validator';
import {
  AdminSessionUser,
  clearAdminCookies,
  hasAdminAccess,
  requestAdminApi,
} from '@/lib/admin-guard';
import AdminHsTemplateManager from '@/components/AdminHsTemplateManager';
import AdminHsReportTab from '@/components/AdminHsReportTab';
import AdminDashboardTab, {
  DashboardTrafficStats,
  DashboardUserItem,
} from '@/components/admin/AdminDashboardTab';
import AdminMembersTab, {
  MemberRecord,
  SaveMemberInput,
} from '@/components/admin/AdminMembersTab';
import AdminHomeMembersTab, {
  HomeMemberRecord,
} from '@/components/admin/AdminHomeMembersTab';
import AdminAuditLogsTab, {
  AuditCategoryFilter,
  AuditLogFilterParams,
  AuditLogItem,
} from '@/components/admin/AdminAuditLogsTab';

type AdminTab =
  | 'dashboard'
  | 'hs_template'
  | 'report'
  | 'members'
  | 'home_members'
  | 'audit_logs'
  | 'feedback';

export interface HsFeedbackRecord {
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

const EMPTY_TRAFFIC: DashboardTrafficStats = {
  totalVisits: 0,
  todayVisits: 0,
  monthVisits: 0,
  monthDailyAvg: 0,
  currentMonthLabel: '',
  dailyItems: [],
  monthlyRows: [],
};

const ISSUE_TYPE_LABELS: Record<string, string> = {
  WRONG_DATA: 'Thông tin bị sai',
  MISSING_DATA: 'Thiếu dữ liệu',
  WRONG_TAX: 'Thuế suất / FTA / chính sách',
  OTHER: 'Góp ý khác',
};

const NAV_ITEMS: { id: AdminTab; label: string; desc: string }[] = [
  { id: 'dashboard', label: 'Dashboard', desc: 'Tổng quan, tài khoản & lượt truy cập' },
  { id: 'hs_template', label: 'HS Code & Template', desc: 'Cập nhật danh mục VN & Trung Quốc' },
  { id: 'report', label: 'Báo cáo HS Code', desc: 'Chi tiết & bộ lọc dữ liệu xuất khẩu' },
  { id: 'members', label: 'Quản trị thành viên', desc: 'Trạng thái tài khoản & quyền hạn' },
  { id: 'home_members', label: 'Quản trị trang chủ thành viên', desc: 'Duyệt & gửi thông báo' },
  {
    id: 'audit_logs',
    label: 'Lịch sử hoạt động',
    desc: 'Tra cứu, chỉnh sửa & backlog kiểm tra',
  },
  {
    id: 'feedback',
    label: 'Xử lí phản ánh',
    desc: 'Tiếp nhận, đọc & đánh dấu đã xử lý',
  },
];

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN');
}

export default function AdminPortalPage() {
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<AdminSessionUser | null>(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Navigation & shared data state
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dayRange, setDayRange] = useState<'7d' | '14d' | '30d'>('14d');

  const [users, setUsers] = useState<MemberRecord[]>([]);
  const [totalHsCodes, setTotalHsCodes] = useState<number>(0);
  const [trafficStats, setTrafficStats] = useState<DashboardTrafficStats>(EMPTY_TRAFFIC);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [notifyingId, setNotifyingId] = useState<string | null>(null);

  // Audit log filter state
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logCategoryFilter, setLogCategoryFilter] = useState<AuditCategoryFilter>('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [logDateFrom, setLogDateFrom] = useState('');
  const [logDateTo, setLogDateTo] = useState('');

  // Feedback management state
  const [feedbacks, setFeedbacks] = useState<HsFeedbackRecord[]>([]);
  const [loadingFeedbacks, setLoadingFeedbacks] = useState(false);
  const [feedbackFilter, setFeedbackFilter] = useState<'ALL' | 'PENDING' | 'RESOLVED'>('ALL');
  const [pendingFeedbackCount, setPendingFeedbackCount] = useState(0);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = useState(0);
  const [selectedFeedback, setSelectedFeedback] = useState<HsFeedbackRecord | null>(null);

  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const resetSessionData = useCallback(() => {
    clearAdminCookies();
    setCurrentUser(null);
    setUsers([]);
    setAuditLogs([]);
    setFeedbacks([]);
    setPendingFeedbackCount(0);
    setUnreadFeedbackCount(0);
    setSelectedFeedback(null);
    setTrafficStats(EMPTY_TRAFFIC);
    setTotalHsCodes(0);
    setLoginPassword('');
  }, []);

  const recordAuditLog = useCallback(
    async (payload: {
      action: string;
      category: 'TRA_CUU' | 'CHINH_SUA' | 'THANH_VIEN' | 'HE_THONG';
      target?: string | null;
      summary: string;
      changes?: Record<string, unknown> | string | null;
    }) => {
      await requestAdminApi('/api/admin/audit-logs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    []
  );

  const loadAuditLogs = useCallback(
    async (opts?: Partial<AuditLogFilterParams>) => {
      setLoadingLogs(true);
      const params = new URLSearchParams({
        category: opts?.category ?? logCategoryFilter,
        q: (opts?.q ?? logSearch).trim(),
        limit: '250',
      });
      const from = opts?.dateFrom ?? logDateFrom;
      const to = opts?.dateTo ?? logDateTo;
      if (from) params.set('dateFrom', from);
      if (to) params.set('dateTo', to);

      const res = await requestAdminApi<{ ok?: boolean; logs?: AuditLogItem[] }>(
        `/api/admin/audit-logs?${params.toString()}`
      );
      if (res.ok && res.data?.ok && Array.isArray(res.data.logs)) {
        setAuditLogs(res.data.logs);
      }
      setLoadingLogs(false);
    },
    [logCategoryFilter, logSearch, logDateFrom, logDateTo]
  );

  const loadFeedbacks = useCallback(
    async (filter: 'ALL' | 'PENDING' | 'RESOLVED' = feedbackFilter) => {
      setLoadingFeedbacks(true);
      try {
        const res = await fetch(`/api/feedback?status=${filter}`, { cache: 'no-store' });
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
        setLoadingFeedbacks(false);
      }
    },
    [feedbackFilter]
  );

  const loadHsCodeCount = useCallback(async () => {
    const res = await requestAdminApi<{ ok?: boolean; totalSystemHsCodes?: number }>(
      '/api/admin/hs-codes?limit=1'
    );
    if (res.ok && res.data?.ok && typeof res.data.totalSystemHsCodes === 'number') {
      setTotalHsCodes(res.data.totalSystemHsCodes);
    }
  }, []);

  const loadTrafficStats = useCallback(async (range: '7d' | '14d' | '30d') => {
    const res = await requestAdminApi<Partial<DashboardTrafficStats> & { ok?: boolean }>(
      `/api/analytics/visit?range=${range}`
    );
    if (res.ok && res.data?.ok) {
      setTrafficStats({
        totalVisits: Number(res.data.totalVisits) || 0,
        todayVisits: Number(res.data.todayVisits) || 0,
        monthVisits: Number(res.data.monthVisits) || 0,
        monthDailyAvg: Number(res.data.monthDailyAvg) || 0,
        currentMonthLabel: String(res.data.currentMonthLabel || ''),
        dailyItems: Array.isArray(res.data.dailyItems) ? res.data.dailyItems : [],
        monthlyRows: Array.isArray(res.data.monthlyRows) ? res.data.monthlyRows : [],
      });
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setErrorMsg('');
    const res = await requestAdminApi<{ users?: MemberRecord[] }>('/api/admin/users');
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        resetSessionData();
      } else {
        setErrorMsg(res.error || 'Không tải được danh sách người dùng.');
      }
      setLoadingUsers(false);
      return;
    }
    setUsers(Array.isArray(res.data?.users) ? res.data.users : []);
    await loadHsCodeCount();
    setLoadingUsers(false);
  }, [loadHsCodeCount, resetSessionData]);

  const refreshWorkspace = useCallback(
    async (range: '7d' | '14d' | '30d' = dayRange) => {
      await Promise.all([
        loadUsers(),
        loadHsCodeCount(),
        loadTrafficStats(range),
        loadAuditLogs(),
        loadFeedbacks(feedbackFilter),
      ]);
    },
    [dayRange, loadUsers, loadHsCodeCount, loadTrafficStats, loadAuditLogs, loadFeedbacks, feedbackFilter]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await requestAdminApi<{ user?: AdminSessionUser } & AdminSessionUser>(
        '/api/auth/me'
      );
      const u = res.data?.user || res.data;
      if (active && res.ok && u && hasAdminAccess(u.role)) {
        setCurrentUser(u);
        await refreshWorkspace('14d');
      }
      if (active) setAuthChecking(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshWorkspace]);

  async function handleMarkFeedbackRead(item: HsFeedbackRecord) {
    setSelectedFeedback(item);
    if (item.isRead) return;
    try {
      const res = await fetch(`/api/feedback/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: true }),
      });
      if (res.ok) {
        setSelectedFeedback({ ...item, isRead: true });
        await loadFeedbacks(feedbackFilter);
      }
    } catch {
      // ignore
    }
  }

  async function handleToggleFeedbackResolved(item: HsFeedbackRecord) {
    setBannerMsg('');
    setErrorMsg('');
    const nextStatus = item.status === 'RESOLVED' ? 'PENDING' : 'RESOLVED';
    try {
      const res = await fetch(`/api/feedback/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          isRead: true,
          resolvedBy: currentUser?.email || 'tvp24018@gmail.com',
        }),
      });
      if (!res.ok) {
        setErrorMsg('Không thể cập nhật trạng thái phản ánh.');
        return;
      }
      await recordAuditLog({
        action: 'UPDATE_FEEDBACK_STATUS',
        category: 'CHINH_SUA',
        target: item.hsCode || item.queryText || item.id,
        summary:
          nextStatus === 'RESOLVED'
            ? `Đánh dấu đã xử lý xong phản ánh (${item.hsCode || item.id})`
            : `Mở lại phản ánh về trạng thái chờ xử lý (${item.hsCode || item.id})`,
      });
      setBannerMsg(
        nextStatus === 'RESOLVED'
          ? 'Đã đánh dấu phản ánh là ĐÃ XỬ LÝ XONG.'
          : 'Đã chuyển phản ánh về trạng thái CHỜ XỬ LÝ.'
      );
      await loadFeedbacks(feedbackFilter);
      setSelectedFeedback((prev) =>
        prev && prev.id === item.id ? { ...prev, status: nextStatus, isRead: true } : prev
      );
    } catch {
      setErrorMsg('Lỗi kết nối khi cập nhật phản ánh.');
    }
  }

  async function handleDeleteFeedback(id: string) {
    setBannerMsg('');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/feedback/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        setErrorMsg('Không thể xóa phản ánh.');
        return;
      }
      if (selectedFeedback?.id === id) setSelectedFeedback(null);
      setBannerMsg('Đã xóa phản ánh.');
      await loadFeedbacks(feedbackFilter);
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa phản ánh.');
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    const trimmedEmail = loginEmail.trim();
    if (!isValidEmail(trimmedEmail)) {
      setLoginError('Email không đúng cú pháp. Vui lòng nhập đúng định dạng (ví dụ: ten@domain.com).');
      return;
    }

    setLoginLoading(true);
    const res = await requestAdminApi<{ user?: AdminSessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: trimmedEmail, password: loginPassword }),
    });
    setLoginLoading(false);

    if (!res.ok || !res.data?.user) {
      setLoginError(res.error || 'Đăng nhập thất bại.');
      return;
    }
    if (!hasAdminAccess(res.data.user.role)) {
      setLoginError('Tài khoản này không có quyền truy cập trang quản trị.');
      return;
    }

    setCurrentUser(res.data.user);
    setLoginPassword('');
    await refreshWorkspace(dayRange);
    await recordAuditLog({
      action: 'ADMIN_LOGIN',
      category: 'HE_THONG',
      target: res.data.user.email,
      summary: `Đăng nhập vào trang quản trị Admin Portal (${res.data.user.role})`,
      changes: { email: res.data.user.email, role: res.data.user.role },
    });
  }

  async function handleSaveMember(input: SaveMemberInput): Promise<boolean> {
    setBannerMsg('');
    setErrorMsg('');
    const res = await requestAdminApi('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        fullName: input.fullName,
        email: input.email,
        password: input.password,
        role: input.role,
        status: input.status,
        validUntil: input.validUntil,
        maxDevices: input.maxDevices,
      }),
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Không thể lưu tài khoản.');
      return false;
    }

    const prev = input.existingUser;
    await recordAuditLog({
      action: prev ? 'UPDATE_USER' : 'CREATE_USER',
      category: 'THANH_VIEN',
      target: input.email,
      summary: prev
        ? `Cập nhật thông tin tài khoản ${input.email}`
        : `Tạo mới tài khoản ${input.email} (${input.role})`,
      changes: {
        before: prev
          ? {
              fullName: prev.fullName ?? null,
              role: prev.role,
              status: prev.status,
              validUntil: prev.validUntil ?? null,
              maxDevices: prev.maxDevices ?? 1,
            }
          : null,
        after: {
          fullName: input.fullName ?? null,
          role: input.role,
          status: input.status,
          validUntil: input.validUntil,
          maxDevices: input.maxDevices,
          passwordUpdated: Boolean(input.password),
        },
      },
    });

    setBannerMsg(`Đã lưu tài khoản ${input.email} thành công.`);
    await Promise.all([loadUsers(), loadAuditLogs()]);
    return true;
  }

  async function handleToggleStatus(target: MemberRecord) {
    setBannerMsg('');
    setErrorMsg('');
    const nextStatus = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const res = await requestAdminApi('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        email: target.email,
        fullName: target.fullName || undefined,
        role: target.role,
        status: nextStatus,
        validUntil: target.validUntil || null,
        maxDevices: isSuperAdmin ? target.maxDevices || 1 : 1,
      }),
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Không cập nhật được trạng thái.');
      return;
    }

    await recordAuditLog({
      action: 'TOGGLE_USER_STATUS',
      category: 'THANH_VIEN',
      target: target.email,
      summary: `Đổi trạng thái tài khoản ${target.email}: ${target.status} ➔ ${nextStatus}`,
      changes: { beforeStatus: target.status, afterStatus: nextStatus },
    });

    setBannerMsg(`Đã chuyển trạng thái ${target.email} sang ${nextStatus}.`);
    await Promise.all([loadUsers(), loadAuditLogs()]);
  }

  async function handleApproveAndNotify(target: HomeMemberRecord) {
    setBannerMsg('');
    setErrorMsg('');
    setNotifyingId(target.id);

    const res = await requestAdminApi('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        email: target.email,
        fullName: target.fullName || undefined,
        role: target.role || 'USER_L2',
        status: 'ACTIVE',
        validUntil: target.validUntil || null,
        maxDevices: isSuperAdmin ? target.maxDevices || 1 : 1,
      }),
    });

    if (!res.ok) {
      setNotifyingId(null);
      setErrorMsg(res.error || 'Không thể duyệt tài khoản.');
      return;
    }

    await requestAdminApi('/api/admin/notify-email', {
      method: 'POST',
      body: JSON.stringify({
        to: target.email,
        subject: 'Tài khoản tra cứu thuế HS Code đã được kích hoạt',
        message: `Xin chào ${target.fullName || target.email}, tài khoản của bạn đã được phê duyệt và kích hoạt.`,
      }),
    });

    await recordAuditLog({
      action: 'APPROVE_AND_NOTIFY',
      category: 'THANH_VIEN',
      target: target.email,
      summary: `Duyệt kích hoạt (ACTIVE) và gửi email thông báo cho ${target.email}`,
      changes: {
        beforeStatus: target.status,
        afterStatus: 'ACTIVE',
        notifiedEmail: target.email,
      },
    });

    setNotifyingId(null);
    setBannerMsg(`Đã duyệt kích hoạt và gửi thông báo cho ${target.email}.`);
    await Promise.all([loadUsers(), loadAuditLogs()]);
  }

  const pendingCount = useMemo(
    () => users.filter((u) => u.status === 'PENDING').length,
    [users]
  );
  const currentTabMeta = useMemo(
    () => NAV_ITEMS.find((n) => n.id === activeTab),
    [activeTab]
  );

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
              autoComplete="username"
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
              autoComplete="current-password"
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

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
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
          className={`fixed lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto inset-y-0 left-0 z-40 w-72 shrink-0 bg-blue-950 text-white flex flex-col justify-between transform transition-transform duration-200 ease-out ${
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
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                const badge =
                  item.id === 'home_members' && pendingCount > 0
                    ? pendingCount
                    : item.id === 'feedback' && pendingFeedbackCount > 0
                    ? pendingFeedbackCount
                    : undefined;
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
                        void loadTrafficStats(dayRange);
                      } else if (item.id === 'audit_logs') {
                        void loadAuditLogs();
                      } else if (item.id === 'feedback') {
                        void loadFeedbacks(feedbackFilter);
                      } else if (item.id === 'report') {
                        void recordAuditLog({
                          action: 'VIEW_HS_REPORT',
                          category: 'TRA_CUU',
                          target: 'Báo cáo HS Code',
                          summary: 'Mở trang tra cứu & bộ lọc Báo cáo HS Code',
                        });
                      } else if (item.id === 'hs_template') {
                        void recordAuditLog({
                          action: 'OPEN_HS_TEMPLATE',
                          category: 'CHINH_SUA',
                          target: 'HS Code & Template',
                          summary: 'Mở khu vực cập nhật danh mục HS Code & Template',
                        });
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
                      {typeof badge === 'number' && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-400 text-blue-950">
                          {badge}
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
                void recordAuditLog({
                  action: 'ADMIN_LOGOUT',
                  category: 'HE_THONG',
                  target: currentUser.email,
                  summary: `Đăng xuất khỏi phiên quản trị (${currentUser.email})`,
                });
                void requestAdminApi('/api/auth/logout', { method: 'POST' });
                resetSessionData();
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-blue-800 hover:bg-red-950/60 hover:border-red-700 text-xs font-semibold text-blue-200 hover:text-red-200 transition"
            >
              Đăng xuất phiên
            </button>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
          <section className="sticky top-14 lg:top-0 z-20 bg-white/95 backdrop-blur-xs rounded-2xl border border-slate-200 px-5 py-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-900 border border-blue-200 uppercase tracking-wide">
                  Dashboard Số Hóa
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  VN ➔ TQ &amp; Quốc tế
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                {currentTabMeta?.label}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{currentTabMeta?.desc}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeTab === 'dashboard' && (
                <select
                  aria-label="Chọn khoảng ngày thống kê"
                  value={dayRange}
                  onChange={(e) => {
                    const nextRange = e.target.value as '7d' | '14d' | '30d';
                    setDayRange(nextRange);
                    void loadTrafficStats(nextRange);
                    void recordAuditLog({
                      action: 'CHANGE_TRAFFIC_RANGE',
                      category: 'TRA_CUU',
                      target: `Biểu đồ ngày (${nextRange})`,
                      summary: `Đổi khung thống kê lượt truy cập sang ${nextRange}`,
                      changes: { range: nextRange },
                    });
                  }}
                  className="bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl px-3.5 py-2 focus:outline-none focus:border-blue-700"
                >
                  <option value="7d">7 ngày gần nhất</option>
                  <option value="14d">14 ngày gần nhất</option>
                  <option value="30d">30 ngày gần nhất</option>
                </select>
              )}

              <button
                type="button"
                onClick={() => {
                  void refreshWorkspace(dayRange);
                  void recordAuditLog({
                    action: 'REFRESH_DATA',
                    category: 'TRA_CUU',
                    target: currentTabMeta?.label || activeTab,
                    summary: `Làm mới dữ liệu tại mục "${currentTabMeta?.label || activeTab}"`,
                  });
                }}
                disabled={loadingUsers || loadingLogs || loadingFeedbacks}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs disabled:opacity-50"
              >
                <span>
                  {loadingUsers || loadingLogs || loadingFeedbacks
                    ? 'Đang tải...'
                    : 'Làm mới dữ liệu'}
                </span>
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
            <AdminDashboardTab
              users={users as DashboardUserItem[]}
              totalHsCodes={totalHsCodes}
              trafficStats={trafficStats}
              dayRange={dayRange}
              onGoToHsTemplate={() => setActiveTab('hs_template')}
            />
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
            <AdminMembersTab
              users={users}
              isSuperAdmin={isSuperAdmin}
              onSaveMember={handleSaveMember}
              onToggleStatus={handleToggleStatus}
              onValidationError={setErrorMsg}
            />
          )}

          {activeTab === 'home_members' && (
            <AdminHomeMembersTab
              users={users as HomeMemberRecord[]}
              notifyingId={notifyingId}
              onApproveAndNotify={handleApproveAndNotify}
            />
          )}

          {activeTab === 'audit_logs' && (
            <AdminAuditLogsTab
              logs={auditLogs}
              loading={loadingLogs}
              categoryFilter={logCategoryFilter}
              searchQuery={logSearch}
              dateFrom={logDateFrom}
              dateTo={logDateTo}
              onCategoryChange={setLogCategoryFilter}
              onSearchChange={setLogSearch}
              onDateFromChange={setLogDateFrom}
              onDateToChange={setLogDateTo}
              onFilterSubmit={loadAuditLogs}
            />
          )}

          {activeTab === 'feedback' && (
            <section className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Danh sách phản ánh ({pendingFeedbackCount} chờ xử lý • {unreadFeedbackCount} chưa đọc)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bấm vào phản ánh để đọc chi tiết &amp; đánh dấu đã đọc; tích ô vuông hoặc bấm nút để đánh dấu đã xử lý xong.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {(['ALL', 'PENDING', 'RESOLVED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setFeedbackFilter(st);
                        void loadFeedbacks(st);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold border transition ${
                        feedbackFilter === st
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {st === 'ALL' ? 'Tất cả' : st === 'PENDING' ? 'Chờ xử lý' : 'Đã xử lý xong'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                {loadingFeedbacks ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    Đang tải danh sách phản ánh...
                  </div>
                ) : feedbacks.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    Chưa có phản ánh nào trong bộ lọc này.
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
                              onClick={() => void handleMarkFeedbackRead(item)}
                              className={`cursor-pointer transition ${
                                !item.isRead
                                  ? 'bg-amber-50/60 hover:bg-amber-50'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={isResolved}
                                  onChange={() => void handleToggleFeedbackResolved(item)}
                                  aria-label="Đánh dấu đã xử lý xong"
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
                                <div className="line-clamp-2 font-medium text-slate-800">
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
                                    Đã xử lý xong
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
                                  onClick={() => void handleToggleFeedbackResolved(item)}
                                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                                >
                                  {isResolved ? 'Mở lại' : 'Đã xử lý xong'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteFeedback(item.id)}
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
                <div className="bg-white rounded-2xl border border-blue-200 p-5 shadow-xs space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="text-sm font-bold text-blue-950">
                        Chi tiết phản ánh —{' '}
                        {selectedFeedback.hsCode || selectedFeedback.queryText || 'Chung'}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Gửi lúc: {formatDateTimeVi(selectedFeedback.createdAt)}
                        {selectedFeedback.contactEmail
                          ? ` • Email liên hệ: ${selectedFeedback.contactEmail}`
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
                      Đã xử lý xong bởi {selectedFeedback.resolvedBy || currentUser.email} lúc{' '}
                      {formatDateTimeVi(selectedFeedback.resolvedAt)}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}