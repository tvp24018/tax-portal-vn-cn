'use client';

import React, { useEffect, useState, useCallback } from 'react';

type AdminTab = 'INTERNAL_MEMBERS' | 'HOME_REGISTRATIONS' | 'CONTENT_HS';

interface CurrentUser {
  id: string;
  email: string;
  name?: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN_L1' | 'USER_L2' | string;
}

interface MemberItem {
  id: string;
  email: string;
  name?: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN_L1' | 'USER_L2' | 'HOME_USER' | string;
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'EXPIRED' | string;
  source?: 'INTERNAL' | 'HOME_REGISTER' | string;
  quotaTotal?: number;
  quotaUsed?: number;
  maxDevices?: number;
  createdAt?: string;
}

interface HsContentItem {
  id: string;
  countryCode: string;
  hsCode: string;
  descriptionVi: string;
  descriptionEn?: string | null;
  unit?: string | null;
  direction: 'IMPORT' | 'EXPORT';
  exportRate?: string | number | null;
  mfnRate?: string | number | null;
  vatRate?: string | number | null;
  specialTax?: string | number | null;
  ftaRatesText?: string;
  policyNote?: string | null;
  legalBasis?: string | null;
}

export default function AdminPortalPage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('INTERNAL_MEMBERS');

  // State 1: Thành viên nội bộ
  const [internalMembers, setInternalMembers] = useState<MemberItem[]>([]);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPassword, setNewMemberPassword] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'ADMIN_L1' | 'USER_L2'>('USER_L2');
  const [newMemberQuota, setNewMemberQuota] = useState(100);
  const [newMemberMaxDevices, setNewMemberMaxDevices] = useState(2);

  // State 2: Thành viên đăng ký từ trang chủ
  const [homeMembers, setHomeMembers] = useState<MemberItem[]>([]);

  // State 3: Nội dung HS Code & Thuế
  const [hsList, setHsList] = useState<HsContentItem[]>([]);
  const [countryCode, setCountryCode] = useState<'VN' | 'CN'>('VN');
  const [direction, setDirection] = useState<'IMPORT' | 'EXPORT'>('IMPORT');
  const [hsCode, setHsCode] = useState('');
  const [descriptionVi, setDescriptionVi] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [unit, setUnit] = useState('');
  const [exportRate, setExportRate] = useState('');
  const [mfnRate, setMfnRate] = useState('');
  const [vatRate, setVatRate] = useState('');
  const [specialTax, setSpecialTax] = useState('');
  const [ftaRatesText, setFtaRatesText] = useState('ACFTA: 0, RCEP: 0');
  const [policyNote, setPolicyNote] = useState('');
  const [legalBasis, setLegalBasis] = useState('');

  // Thông báo trạng thái chung
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canCreateAdminL1 = currentUser?.role === 'SUPER_ADMIN';
  const canCreateUserL2 =
    currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'ADMIN_L1';

  useEffect(() => {
    if (!canCreateAdminL1 && newMemberRole === 'ADMIN_L1') {
      setNewMemberRole('USER_L2');
    }
  }, [canCreateAdminL1, newMemberRole]);

  const loadSessionAndData = useCallback(async () => {
    setAuthLoading(true);
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (meRes.ok) {
        const meJson = await meRes.json();
        setCurrentUser(meJson.user || meJson || null);
      } else {
        setCurrentUser(null);
      }

      const [usersRes, hsRes] = await Promise.all([
        fetch('/api/admin/users', { cache: 'no-store' }),
        fetch('/api/admin/hs-codes', { cache: 'no-store' }),
      ]);

      if (usersRes.ok) {
        const usersJson = await usersRes.json();
        const allUsers: MemberItem[] = usersJson.users || usersJson.data || [];
        setInternalMembers(
          allUsers.filter(
            (u) => u.source !== 'HOME_REGISTER' && u.role !== 'HOME_USER'
          )
        );
        setHomeMembers(
          allUsers.filter(
            (u) => u.source === 'HOME_REGISTER' || u.role === 'HOME_USER' || u.status === 'PENDING'
          )
        );
      }

      if (hsRes.ok) {
        const hsJson = await hsRes.json();
        const rawItems = hsJson.items || hsJson.data || [];
        const normalized: HsContentItem[] = rawItems.map((row: Record<string, unknown>) => {
          const firstRate = Array.isArray(row.taxRates) && row.taxRates.length > 0
            ? (row.taxRates[0] as Record<string, unknown>)
            : row;
          const ftaObj = (firstRate.ftaRates as Record<string, unknown> | null) || null;
          const ftaFormatted = ftaObj
            ? Object.entries(ftaObj)
                .map(([k, v]) => `${k}: ${v}`)
                .join(', ')
            : '';
          return {
            id: String(row.id || ''),
            countryCode: String(row.countryCode || 'VN'),
            hsCode: String(row.hsCode || ''),
            descriptionVi: String(row.descriptionVi || ''),
            descriptionEn: (row.descriptionEn as string | null) ?? null,
            unit: (row.unit as string | null) ?? null,
            direction: ((firstRate.direction as 'IMPORT' | 'EXPORT') || 'IMPORT'),
            exportRate: (firstRate.exportRate as string | number | null) ?? null,
            mfnRate: (firstRate.mfnRate as string | number | null) ?? null,
            vatRate: (firstRate.vatRate as string | number | null) ?? null,
            specialTax: (firstRate.specialTax as string | number | null) ?? null,
            ftaRatesText: ftaFormatted,
            policyNote: (firstRate.policyNote as string | null) ?? null,
            legalBasis: (firstRate.legalBasis as string | null) ?? null,
          };
        });
        setHsList(normalized);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Không thể tải dữ liệu quản trị từ máy chủ.' });
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessionAndData();
  }, [loadSessionAndData]);

  // 1. Tạo thành viên nội bộ (Admin cấp 1 / User cấp 2)
  const handleCreateInternalMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateUserL2) {
      setFeedback({ type: 'err', text: 'Tài khoản của bạn không có quyền tạo thành viên.' });
      return;
    }
    if (newMemberRole === 'ADMIN_L1' && !canCreateAdminL1) {
      setFeedback({ type: 'err', text: 'Chỉ Super Admin mới có quyền tạo Admin cấp 1.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newMemberEmail.trim(),
          name: newMemberName.trim() || undefined,
          password: newMemberPassword,
          role: newMemberRole,
          source: 'INTERNAL',
          status: 'ACTIVE',
          quotaTotal: Number(newMemberQuota) || 0,
          maxDevices: Number(newMemberMaxDevices) || 1,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'Tạo thành viên nội bộ thất bại.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text: `Đã tạo tài khoản ${newMemberRole} (${newMemberEmail.trim()}) thành công.`,
      });
      setNewMemberEmail('');
      setNewMemberName('');
      setNewMemberPassword('');
      await loadSessionAndData();
    } catch {
      setFeedback({ type: 'err', text: 'Lỗi kết nối khi tạo thành viên nội bộ.' });
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Duyệt / khóa thành viên đăng ký từ trang chủ
  const handleModerateHomeMember = async (userId: string, nextStatus: 'ACTIVE' | 'SUSPENDED') => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'Cập nhật trạng thái thất bại.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text:
          nextStatus === 'ACTIVE'
            ? 'Đã duyệt tài khoản trang chủ thành công.'
            : 'Đã cập nhật trạng thái tạm khóa tài khoản.',
      });
      await loadSessionAndData();
    } catch {
      setFeedback({ type: 'err', text: 'Lỗi kết nối khi cập nhật trạng thái thành viên.' });
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Lưu HS Code & các mẫu thuế liên quan
  const handleSaveHsContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const parsedFta: Record<string, string | number> = {};
    ftaRatesText
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((pair) => {
        const [k, v] = pair.split(':').map((s) => s.trim());
        if (k && v !== undefined && v !== '') {
          const num = Number(v);
          parsedFta[k] = Number.isNaN(num) ? v : num;
        }
      });

    try {
      const res = await fetch('/api/admin/hs-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode,
          hsCode: hsCode.trim(),
          descriptionVi: descriptionVi.trim(),
          descriptionEn: descriptionEn.trim() || null,
          unit: unit.trim() || null,
          direction,
          exportRate: exportRate === '' ? null : Number(exportRate),
          mfnRate: mfnRate === '' ? null : Number(mfnRate),
          vatRate: vatRate === '' ? null : Number(vatRate),
          specialTax: specialTax === '' ? null : Number(specialTax),
          ftaRates: Object.keys(parsedFta).length > 0 ? parsedFta : null,
          policyNote: policyNote.trim() || null,
          legalBasis: legalBasis.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'Lưu HS Code & thuế thất bại.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text: `Đã lưu mã HS ${hsCode.trim()} (${countryCode} - ${direction}) cho trang chủ hiển thị.`,
      });
      setHsCode('');
      setDescriptionVi('');
      setDescriptionEn('');
      setUnit('');
      setExportRate('');
      setMfnRate('');
      setVatRate('');
      setSpecialTax('');
      setPolicyNote('');
      setLegalBasis('');
      await loadSessionAndData();
    } catch {
      setFeedback({ type: 'err', text: 'Lỗi kết nối khi lưu nội dung HS Code.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header quản trị */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <span className="inline-block rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-medium text-white">
              ADMIN PORTAL
            </span>
            <h1 className="mt-1 text-lg font-bold text-slate-900">
              Trang Quản Trị Hệ Thống & Nội Dung HS Code
            </h1>
            <p className="text-xs text-slate-500">
              {authLoading
                ? 'Đang kiểm tra phiên quản trị...'
                : currentUser
                  ? `Đang đăng nhập: ${currentUser.email} · Vai trò: ${currentUser.role}`
                  : 'Chưa xác thực phiên quản trị — vui lòng đăng nhập để thao tác'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <a
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Xem trang chủ
            </a>
            <a
              href="/login"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700"
            >
              Đăng nhập
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {/* 3 Chức năng lớn */}
        <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveTab('INTERNAL_MEMBERS')}
            className={`rounded-xl border p-4 text-left transition ${
              activeTab === 'INTERNAL_MEMBERS'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-semibold uppercase opacity-80">Chức năng 1</div>
            <div className="mt-1 text-base font-bold">Quản trị thành viên nội bộ</div>
            <p className="mt-1 text-xs opacity-80">
              Tạo Admin cấp 1, User cấp 2; Admin cấp 1 được tạo User cấp 2.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('HOME_REGISTRATIONS')}
            className={`rounded-xl border p-4 text-left transition ${
              activeTab === 'HOME_REGISTRATIONS'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-semibold uppercase opacity-80">Chức năng 2</div>
            <div className="mt-1 text-base font-bold">Quản trị thành viên trang chủ</div>
            <p className="mt-1 text-xs opacity-80">
              Duyệt hoặc khóa các tài khoản đăng ký từ Mục Đăng Ký trên trang chủ.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('CONTENT_HS')}
            className={`rounded-xl border p-4 text-left transition ${
              activeTab === 'CONTENT_HS'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-semibold uppercase opacity-80">Chức năng 3</div>
            <div className="mt-1 text-base font-bold">Mục nội dung HS Code & Thuế</div>
            <p className="mt-1 text-xs opacity-80">
              Cập nhật trường HS Code và các mẫu thuế liên quan để trang chủ hiển thị.
            </p>
          </button>
        </div>

        {/* Thông báo phản hồi */}
        {feedback && (
          <div
            className={`mb-6 rounded-xl border p-4 text-sm ${
              feedback.type === 'ok'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-rose-300 bg-rose-50 text-rose-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* TAB 1: QUẢN TRỊ THÀNH VIÊN NỘI BỘ */}
        {activeTab === 'INTERNAL_MEMBERS' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateInternalMember}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-base font-bold text-slate-900">
                Tạo tài khoản nội bộ (Admin cấp 1 / User cấp 2)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Super Admin có thể tạo cả Admin cấp 1 và User cấp 2; Admin cấp 1 có quyền tạo User cấp 2.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Cấp bậc tài khoản
                  </label>
                  <select
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value as 'ADMIN_L1' | 'USER_L2')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {canCreateAdminL1 && <option value="ADMIN_L1">Admin cấp 1 (ADMIN_L1)</option>}
                    <option value="USER_L2">User cấp 2 (USER_L2)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email đăng nhập
                  </label>
                  <input
                    type="email"
                    required
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    placeholder="member@company.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Họ tên / Đơn vị
                  </label>
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Tên thành viên"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mật khẩu khởi tạo
                  </label>
                  <input
                    type="password"
                    required
                    value={newMemberPassword}
                    onChange={(e) => setNewMemberPassword(e.target.value)}
                    placeholder="Tối thiểu 8 ký tự"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Hạn mức tra cứu (lượt)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newMemberQuota}
                    onChange={(e) => setNewMemberQuota(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Số thiết bị tối đa
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newMemberMaxDevices}
                    onChange={(e) => setNewMemberMaxDevices(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="mt-4">
                <button
                  type="submit"
                  disabled={submitting || !canCreateUserL2}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? 'Đang tạo...' : 'Tạo thành viên nội bộ'}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">
                Danh sách thành viên nội bộ ({internalMembers.length})
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Cấp bậc</th>
                      <th className="py-2 pr-4">Trạng thái</th>
                      <th className="py-2 pr-4">Hạn mức</th>
                      <th className="py-2">Thiết bị tối đa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {internalMembers.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 pr-4 font-medium">{m.email}</td>
                        <td className="py-2.5 pr-4">{m.role}</td>
                        <td className="py-2.5 pr-4">{m.status}</td>
                        <td className="py-2.5 pr-4">
                          {m.quotaUsed ?? 0}/{m.quotaTotal ?? 0}
                        </td>
                        <td className="py-2.5">{m.maxDevices ?? 1}</td>
                      </tr>
                    ))}
                    {internalMembers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                          Chưa có dữ liệu thành viên nội bộ.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: QUẢN TRỊ THÀNH VIÊN TRANG CHỦ */}
        {activeTab === 'HOME_REGISTRATIONS' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">
              Duyệt thành viên đăng ký từ Mục Đăng Ký trên trang chủ
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Các tài khoản người xem đăng ký ở trang chủ sẽ hiển thị tại đây để quản trị viên phê duyệt.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Họ tên</th>
                    <th className="py-2 pr-4">Trạng thái</th>
                    <th className="py-2 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {homeMembers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-medium">{u.email}</td>
                      <td className="py-2.5 pr-4">{u.name || '—'}</td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : u.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-2">
                        <button
                          type="button"
                          disabled={submitting || u.status === 'ACTIVE'}
                          onClick={() => handleModerateHomeMember(u.id, 'ACTIVE')}
                          className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                        >
                          Duyệt
                        </button>
                        <button
                          type="button"
                          disabled={submitting || u.status === 'SUSPENDED'}
                          onClick={() => handleModerateHomeMember(u.id, 'SUSPENDED')}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          Khóa
                        </button>
                      </td>
                    </tr>
                  ))}
                  {homeMembers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                        Hiện chưa có tài khoản đăng ký trang chủ chờ duyệt.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: MỤC NỘI DUNG (HS CODE & CÁC MẪU THUẾ LIÊN QUAN) */}
        {activeTab === 'CONTENT_HS' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveHsContent}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-base font-bold text-slate-900">
                Cập nhật HS Code & các mẫu thuế liên quan
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Dữ liệu cập nhật tại đây sẽ được trang chủ hiển thị cho người xem tra cứu.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Thị trường
                  </label>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value as 'VN' | 'CN')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="VN">Việt Nam (VN)</option>
                    <option value="CN">Trung Quốc (CN)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Chiều giao dịch
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as 'IMPORT' | 'EXPORT')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="IMPORT">Nhập khẩu (IMPORT)</option>
                    <option value="EXPORT">Xuất khẩu (EXPORT)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mã HS Code
                  </label>
                  <input
                    type="text"
                    required
                    value={hsCode}
                    onChange={(e) => setHsCode(e.target.value)}
                    placeholder="Ví dụ: 09012110"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Đơn vị tính
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="kg, chiếc, tấn..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mô tả hàng hóa (Tiếng Việt)
                  </label>
                  <input
                    type="text"
                    required
                    value={descriptionVi}
                    onChange={(e) => setDescriptionVi(e.target.value)}
                    placeholder="Tên hàng hóa hiển thị trên trang chủ"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mô tả hàng hóa (Tiếng Anh)
                  </label>
                  <input
                    type="text"
                    value={descriptionEn}
                    onChange={(e) => setDescriptionEn(e.target.value)}
                    placeholder="English description (tùy chọn)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Thuế Xuất khẩu (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={exportRate}
                    onChange={(e) => setExportRate(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Thuế MFN (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={mfnRate}
                    onChange={(e) => setMfnRate(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Thuế VAT (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={vatRate}
                    onChange={(e) => setVatRate(e.target.value)}
                    placeholder="8 hoặc 10"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Thuế đặc thù (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={specialTax}
                    onChange={(e) => setSpecialTax(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Biểu thuế FTA (dạng KEY: RATE, cách nhau dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={ftaRatesText}
                    onChange={(e) => setFtaRatesText(e.target.value)}
                    placeholder="ACFTA: 0, RCEP: 0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Chính sách / Lưu ý
                  </label>
                  <input
                    type="text"
                    value={policyNote}
                    onChange={(e) => setPolicyNote(e.target.value)}
                    placeholder="Ghi chú chính sách"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Căn cứ pháp lý
                  </label>
                  <input
                    type="text"
                    value={legalBasis}
                    onChange={(e) => setLegalBasis(e.target.value)}
                    placeholder="Nghị định / Thông tư"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="mt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu HS Code & Biểu thuế'}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">
                Danh sách HS Code & Thuế đang quản lý ({hsList.length})
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Quốc gia / Chiều</th>
                      <th className="py-2 pr-4">HS Code</th>
                      <th className="py-2 pr-4">Mô tả</th>
                      <th className="py-2 pr-4">XK / MFN / VAT</th>
                      <th className="py-2">FTA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hsList.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-4 text-xs font-semibold">
                          {row.countryCode} · {row.direction}
                        </td>
                        <td className="py-2.5 pr-4 font-mono font-bold">{row.hsCode}</td>
                        <td className="py-2.5 pr-4">{row.descriptionVi}</td>
                        <td className="py-2.5 pr-4 text-xs">
                          XK: {row.exportRate ?? '—'}% | MFN: {row.mfnRate ?? '—'}% | VAT:{' '}
                          {row.vatRate ?? '—'}%
                        </td>
                        <td className="py-2.5 text-xs">{row.ftaRatesText || '—'}</td>
                      </tr>
                    ))}
                    {hsList.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                          Chưa có mã HS nào được cập nhật.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}