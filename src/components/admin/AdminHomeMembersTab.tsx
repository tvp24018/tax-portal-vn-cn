'use client';

import React, { useMemo, useState } from 'react';

export type HomeStatusFilter = 'ALL' | 'PENDING' | 'ACTIVE' | 'SUSPENDED';

export interface HomeMemberRecord {
  id: string;
  email: string;
  fullName?: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN_L1' | 'USER_L2' | string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | string;
  validUntil?: string | null;
  maxDevices?: number | null;
  createdAt?: string;
}

interface AdminHomeMembersTabProps {
  users: HomeMemberRecord[];
  notifyingId: string | null;
  onApproveAndNotify: (target: HomeMemberRecord) => void | Promise<void>;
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

export default function AdminHomeMembersTab({
  users,
  notifyingId,
  onApproveAndNotify,
}: AdminHomeMembersTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<HomeStatusFilter>('ALL');

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = users.filter((u) => {
      if (statusFilter !== 'ALL' && u.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.fullName || '').toLowerCase().includes(q) ||
        u.status.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      const aPending = a.status === 'PENDING' ? 0 : 1;
      const bPending = b.status === 'PENDING' ? 0 : 1;
      return aPending - bPending;
    });
  }, [users, search, statusFilter]);

  return (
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
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo email hoặc tên..."
          className="w-full sm:w-64 rounded-xl border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'PENDING', 'ACTIVE', 'SUSPENDED'] as HomeStatusFilter[]).map((st) => {
          const selected = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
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
            {filteredMembers.map((u) => (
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
                    onClick={() => void onApproveAndNotify(u)}
                    className="rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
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
  );
}