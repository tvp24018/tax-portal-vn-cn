'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface AccountUser {
  id: string;
  email: string;
  fullName: string | null;
  role: string;
  status: string;
  allowedCountries: string[];
  validUntil: string | null;
  maxDevices: number;
  maxSubAccounts: number;
  quotaTotal: number;
  quotaUsed: number;
}

interface SessionRow {
  id: string;
  userAgent: string | null;
  lastSeenAt: string;
  createdAt: string;
}

interface LedgerRow {
  id: string;
  amount: string | number;
  currency: string;
  planName: string | null;
  quotaDelta: number;
  daysDelta: number;
  note: string | null;
  createdAt: string;
}

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<AccountUser | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [ledgers, setLedgers] = useState<LedgerRow[]>([]);
  const [subAccountsCount, setSubAccountsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/account', { cache: 'no-store' });
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const data = await res.json();
        if (res.ok) {
          setUser(data.user);
          setSessions(data.sessions || []);
          setLedgers(data.ledgers || []);
          setSubAccountsCount(data.subAccountsCount || 0);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Đang tải thông tin tài khoản...
      </div>
    );
  }

  if (!user) return null;

  const remainingQuota =
    user.role === 'SUPER_ADMIN' || user.quotaTotal <= 0
      ? 'Không giới hạn'
      : Math.max(0, user.quotaTotal - user.quotaUsed);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
              TÀI KHOẢN CÁ NHÂN
            </span>
            <h1 className="mt-1 text-lg font-bold">{user.email}</h1>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <a
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Trang tra cứu
            </a>
            {(user.role === 'SUPER_ADMIN' || user.role === 'ADMIN_L1') && (
              <a
                href="/admin"
                className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
              >
                Admin Portal
              </a>
            )}
            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        {/* Thẻ chỉ số tài khoản */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs text-slate-500">Vai trò & Trạng thái</div>
            <div className="mt-1 font-mono text-base font-bold text-slate-900">{user.role}</div>
            <div className="mt-0.5 text-xs font-semibold text-emerald-700">{user.status}</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs text-slate-500">Hạn mức tra cứu còn lại</div>
            <div className="mt-1 text-xl font-bold text-slate-900">{remainingQuota}</div>
            <div className="mt-0.5 text-xs text-slate-500">
              Đã dùng {user.quotaUsed} / {user.quotaTotal || '∞'}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs text-slate-500">Hạn sử dụng</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {user.validUntil ? new Date(user.validUntil).toLocaleDateString('vi-VN') : 'Vô thời hạn'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Thị trường: {(user.allowedCountries || []).join(', ') || 'VN, CN'}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs text-slate-500">Thiết bị & Tài khoản con</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {sessions.length} / {user.role === 'SUPER_ADMIN' ? '∞' : user.maxDevices} thiết bị
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Sub-users: {subAccountsCount} / {user.maxSubAccounts || 0}
            </div>
          </div>
        </div>

        {/* Phiên đăng nhập / Thiết bị */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-base font-bold">Thiết bị & Phiên đăng nhập đang hoạt động</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Session ID</th>
                  <th className="px-3 py-2 font-semibold">Trình duyệt / Thiết bị</th>
                  <th className="px-3 py-2 font-semibold">Đăng nhập lúc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2 font-mono text-slate-600">{s.id.slice(0, 12)}...</td>
                    <td className="px-3 py-2 text-slate-800">{s.userAgent || 'Thiết bị web'}</td>
                    <td className="px-3 py-2 text-slate-500">
                      {new Date(s.createdAt).toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lịch sử gia hạn & công nợ BillingLedger */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-base font-bold">Lịch sử gia hạn, Quota & Công nợ (BillingLedger)</h2>
          {ledgers.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có giao dịch gia hạn hoặc ghi nhận công nợ nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Thời gian</th>
                    <th className="px-3 py-2 font-semibold">Gói / Nội dung</th>
                    <th className="px-3 py-2 font-semibold">Quota</th>
                    <th className="px-3 py-2 font-semibold">Ngày dùng</th>
                    <th className="px-3 py-2 font-semibold">Số tiền</th>
                    <th className="px-3 py-2 font-semibold">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgers.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 text-slate-500">
                        {new Date(l.createdAt).toLocaleDateString('vi-VN')}
                      </td>
                      <td className="px-3 py-2 font-semibold">{l.planName || '—'}</td>
                      <td className="px-3 py-2">
                        {l.quotaDelta >= 0 ? `+${l.quotaDelta}` : l.quotaDelta}
                      </td>
                      <td className="px-3 py-2">
                        {l.daysDelta >= 0 ? `+${l.daysDelta}d` : `${l.daysDelta}d`}
                      </td>
                      <td className="px-3 py-2 font-semibold">
                        {Number(l.amount).toLocaleString('vi-VN')} {l.currency}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{l.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}