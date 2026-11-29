'use client';

import React, { useEffect, useState } from 'react';
import { isValidEmail } from '@/lib/email-validator';
import { buildSafeMemberPayload } from '@/lib/admin-guard';

export interface MemberRecord {
  id: string;
  email: string;
  fullName?: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN_L1' | 'USER_L2' | string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | string;
  validUntil?: string | null;
  maxDevices?: number | null;
  createdAt?: string;
}

export interface SaveMemberInput {
  email: string;
  fullName?: string;
  password?: string;
  role: string;
  status: string;
  validUntil: string | null;
  maxDevices: number;
  existingUser?: MemberRecord;
}

interface AdminMembersTabProps {
  users: MemberRecord[];
  isSuperAdmin: boolean;
  onSaveMember: (input: SaveMemberInput) => Promise<boolean>;
  onToggleStatus: (target: MemberRecord) => void | Promise<void>;
  onValidationError: (message: string) => void;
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

export default function AdminMembersTab({
  users,
  isSuperAdmin,
  onSaveMember,
  onToggleStatus,
  onValidationError,
}: AdminMembersTabProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'ADMIN_L1' | 'USER_L2'>('USER_L2');
  const [status, setStatus] = useState<'ACTIVE' | 'SUSPENDED'>('ACTIVE');
  const [validUntil, setValidUntil] = useState('');
  const [maxDevices, setMaxDevices] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) {
      setMaxDevices(1);
    }
  }, [isSuperAdmin]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      onValidationError('Email không đúng cú pháp. Không thể lưu tài khoản.');
      return;
    }

    const existingUser = users.find(
      (u) => u.email.toLowerCase() === trimmedEmail.toLowerCase()
    );
    const safePayload = buildSafeMemberPayload({
      email: trimmedEmail,
      fullName,
      password,
      role,
      status,
      validUntil,
      maxDevices,
      isSuperAdmin,
    });

    setSubmitting(true);
    const saved = await onSaveMember({
      email: safePayload.email,
      fullName: safePayload.fullName,
      password: safePayload.password,
      role: safePayload.role,
      status: safePayload.status,
      validUntil: safePayload.validUntil,
      maxDevices: safePayload.maxDevices,
      existingUser,
    });
    setSubmitting(false);

    if (saved) {
      setFullName('');
      setEmail('');
      setPassword('');
      setValidUntil('');
      if (!isSuperAdmin) setMaxDevices(1);
    }
  }

  return (
    <section className="space-y-6">
      {/* Danh sách thành viên rộng toàn bộ chiều ngang */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 overflow-x-auto shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Quản lý danh sách thành viên ({users.length})
            </h3>
            <p className="text-xs text-slate-500">
              Hiển thị đầy đủ tài khoản, vai trò, ngày hết hạn, số thiết bị và trạng thái
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-blue-900 bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg shrink-0">
            {formatInt(users.length)} tài khoản
          </span>
        </div>

        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase bg-slate-50/70">
              <th className="py-3 px-3">Tài khoản</th>
              <th className="py-3 px-3">Role</th>
              <th className="py-3 px-3">Hết hạn</th>
              <th className="py-3 px-3 text-center">Thiết bị</th>
              <th className="py-3 px-3">Trạng thái</th>
              <th className="py-3 px-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-3">
                  <div className="font-semibold text-slate-900">{u.email}</div>
                  <div className="text-xs text-slate-500">{u.fullName || 'Chưa đặt tên'}</div>
                </td>
                <td className="py-3 px-3 text-xs font-mono font-bold text-blue-900 whitespace-nowrap">
                  {u.role}
                </td>
                <td className="py-3 px-3 text-xs font-mono text-slate-700 whitespace-nowrap">
                  {formatDateDisplay(u.validUntil)}
                </td>
                <td className="py-3 px-3 text-xs font-mono text-center text-slate-700">
                  {u.maxDevices ?? 1}
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  {renderStatusBadge(u.status)}
                </td>
                <td className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => void onToggleStatus(u)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    {u.status === 'ACTIVE' ? 'Khóa' : 'Kích hoạt'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Form tạo / cập nhật tài khoản nằm ngang phía dưới */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Tạo hoặc cập nhật tài khoản thành viên
            </h3>
            <p className="text-xs text-slate-500">
              Nhập email có sẵn để cập nhật quyền/trạng thái hoặc nhập email mới để tạo tài khoản
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Họ tên</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@company.com"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mật khẩu (để trống nếu cập nhật tài khoản cũ)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Vai trò
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'ADMIN_L1' | 'USER_L2')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              <option value="USER_L2">USER_L2 (Người dùng)</option>
              {isSuperAdmin && <option value="ADMIN_L1">ADMIN_L1 (Admin)</option>}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Trạng thái
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'SUSPENDED')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hiệu lực đến ngày
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Thiết bị tối đa
              </label>
              <input
                type="number"
                min={1}
                max={20}
                disabled={!isSuperAdmin}
                value={isSuperAdmin ? maxDevices : 1}
                onChange={(e) => setMaxDevices(Number(e.target.value) || 1)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto min-w-[220px] rounded-xl bg-blue-950 text-white px-6 py-2.5 text-sm font-semibold hover:bg-blue-900 disabled:opacity-60 transition"
          >
            {submitting ? 'Đang lưu...' : 'Lưu tài khoản'}
          </button>
        </div>
      </form>
    </section>
  );
}