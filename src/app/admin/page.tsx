'use client';

import * as XLSX from 'xlsx';
import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface LedgerEntry {
  id: string;
  amount: string | number;
  currency: string;
  planName: string | null;
  quotaDelta: number;
  daysDelta: number;
  note: string | null;
  createdAt: string;
}

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN_L1' | 'USER_L2';
  status: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  parentAdminId: string | null;
  allowedCountries: string[];
  validUntil: string | null;
  maxDevices: number;
  maxSubAccounts: number;
  quotaTotal: number;
  quotaUsed: number;
  billingLedgers?: LedgerEntry[];
}

interface TaxRowItem {
  id: string;
  countryCode: string;
  hsCode: string;
  descriptionVi: string;
  unit: string | null;
  taxRates: Array<{
    id: string;
    direction: 'EXPORT' | 'IMPORT';
    exportRate: string | number | null;
    mfnRate: string | number | null;
    vatRate: string | number | null;
    ftaRates: Record<string, unknown> | null;
  }>;
}

export default function AdminPortalPage() {
  const router = useRouter();
  const [me, setMe] = useState<{ email: string; role: string; fullName?: string | null } | null>(null);
  const [activeTab, setActiveTab] = useState<'users' | 'tax' | 'import'>('users');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [taxItems, setTaxItems] = useState<TaxRowItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form tạo user mới
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('User@123456');
  const [newRole, setNewRole] = useState<'USER_L2' | 'ADMIN_L1'>('USER_L2');
  const [newQuota, setNewQuota] = useState(100);
  const [newDays, setNewDays] = useState(30);
  const [newCountries, setNewCountries] = useState<string[]>(['VN', 'CN']);

  // Form cấp quota / gia hạn / công nợ
  const [selectedUserId, setSelectedUserId] = useState('');
  const [quotaDelta, setQuotaDelta] = useState(50);
  const [daysDelta, setDaysDelta] = useState(30);
  const [amount, setAmount] = useState(0);
  const [planName, setPlanName] = useState('Gói nâng cấp');
  const [billingNote, setBillingNote] = useState('');

  // Form CMS biểu thuế đơn lẻ
  const [taxCountry, setTaxCountry] = useState<'VN' | 'CN'>('CN');
  const [taxDirection, setTaxDirection] = useState<'IMPORT' | 'EXPORT'>('IMPORT');
  const [hsCode, setHsCode] = useState('');
  const [descriptionVi, setDescriptionVi] = useState('');
  const [unit, setUnit] = useState('kg');
  const [mfnRate, setMfnRate] = useState('10');
  const [vatRate, setVatRate] = useState('13');
  const [ftaJson, setFtaJson] = useState('{"ACFTA_Form_E": 0}');

  // Khung Import Excel & JSON
  const [excelRows, setExcelRows] = useState<Record<string, unknown>[]>([]);
  const [excelFileName, setExcelFileName] = useState<string>('');
  const [importingExcel, setImportingExcel] = useState(false);

  const [bulkJson, setBulkJson] = useState(
    JSON.stringify(
      [
        {
          countryCode: 'CN',
          hsCode: '09012110',
          direction: 'IMPORT',
          descriptionVi: '烘焙咖啡（未脱咖啡因，未磨）',
          unit: 'kg',
          mfnRate: 15,
          vatRate: 13,
          ftaRates: { ACFTA_Form_E: 0 },
        },
      ],
      null,
      2
    )
  );

  const loadUsers = useCallback(async () => {
    const res = await fetch('/api/admin/users', { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      router.push('/login');
      return;
    }
    const data = await res.json();
    if (res.ok) {
      setUsers(data.users || []);
      if (data.users?.length && !selectedUserId) {
        setSelectedUserId(data.users[0].id);
      }
    }
  }, [router, selectedUserId]);

  const loadTax = useCallback(async () => {
    const res = await fetch('/api/admin/tax', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setTaxItems(data.items || []);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      if (!data.user || (data.user.role !== 'SUPER_ADMIN' && data.user.role !== 'ADMIN_L1')) {
        router.push('/login');
        return;
      }
      setMe(data.user);
      await loadUsers();
      await loadTax();
    })();
  }, [router, loadUsers, loadTax]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setErrorMsg(null);

    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: newEmail,
        fullName: newName,
        password: newPassword,
        role: newRole,
        quotaTotal: newQuota,
        daysValid: newDays,
        allowedCountries: newCountries,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Không thể tạo tài khoản.');
      return;
    }
    setNewEmail('');
    setNewName('');
    setMessage(`Đã tạo tài khoản ${data.user.email} (${data.user.role}).`);
    await loadUsers();
  };

  const handleBillingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    setMessage(null);
    setErrorMsg(null);

    const res = await fetch(`/api/admin/users/${selectedUserId}/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quotaDelta: Number(quotaDelta),
        daysDelta: Number(daysDelta),
        amount: Number(amount),
        planName,
        note: billingNote,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Lỗi cập nhật quota/gia hạn.');
      return;
    }
    setBillingNote('');
    setMessage(`Đã cập nhật hạn mức & ghi sổ công nợ cho ${data.user.email}.`);
    await loadUsers();
  };

  const handleSaveTax = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setErrorMsg(null);

    const res = await fetch('/api/admin/tax', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        countryCode: taxCountry,
        direction: taxDirection,
        hsCode,
        descriptionVi,
        unit,
        mfnRate,
        vatRate,
        ftaRates: ftaJson,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Không thể lưu biểu thuế.');
      return;
    }
    setHsCode('');
    setDescriptionVi('');
    setMessage(`Đã lưu biểu thuế mã ${taxCountry} thành công.`);
    await loadTax();
  };

  const handleDownloadSampleExcel = () => {
    const sampleData = [
      {
        countryCode: 'CN',
        direction: 'IMPORT',
        hsCode: '09012110',
        descriptionVi: 'Cà phê đã rang, chưa khử caffein, chưa xay',
        descriptionEn: 'Roasted coffee, not decaffeinated, not ground',
        unit: 'kg',
        exportRate: '',
        mfnRate: 15,
        vatRate: 13,
        specialTax: '',
        ftaRates: '{"ACFTA_Form_E": 0, "RCEP": 5}',
        policyNote: 'Đăng ký cơ sở sản xuất thực phẩm nhập khẩu (GACC)',
        legalBasis: 'Biểu thuế XNK Trung Quốc 2026',
      },
      {
        countryCode: 'VN',
        direction: 'EXPORT',
        hsCode: '08106000',
        descriptionVi: 'Sầu riêng tươi',
        descriptionEn: 'Fresh durians',
        unit: 'kg',
        exportRate: 0,
        mfnRate: '',
        vatRate: 0,
        specialTax: '',
        ftaRates: '',
        policyNote: 'Mã số vùng trồng & cơ sở đóng gói được phê duyệt',
        legalBasis: 'Nghị định biểu thuế XNK Việt Nam 2026',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'TaxRates');
    XLSX.writeFile(workbook, 'mau_import_bieu_thue_vn_cn.xlsx');
  };

  const handleExcelFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setMessage(null);
    setExcelFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
      });
      setExcelRows(rows);
      if (rows.length === 0) {
        setErrorMsg('File Excel không có dòng dữ liệu nào.');
      }
    } catch {
      setErrorMsg('Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx / .xls / .csv.');
      setExcelRows([]);
    }
  };

  const handleConfirmExcelImport = async () => {
    if (excelRows.length === 0) return;
    setImportingExcel(true);
    setErrorMsg(null);
    setMessage(null);

    try {
      const res = await fetch('/api/admin/tax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: excelRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Import thất bại.');
        return;
      }
      setMessage(
        `Đã import thành công ${data.processedCount}/${excelRows.length} dòng từ file "${excelFileName}".`
      );
      setExcelRows([]);
      setExcelFileName('');
      await loadTax();
    } catch {
      setErrorMsg('Lỗi kết nối khi import dữ liệu Excel.');
    } finally {
      setImportingExcel(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setErrorMsg(null);

    try {
      const parsed = JSON.parse(bulkJson);
      const rows = Array.isArray(parsed) ? parsed : [parsed];
      const res = await fetch('/api/admin/tax', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Lỗi nhập dữ liệu hàng loạt.');
        return;
      }
      setMessage(`Đã nhập thành công ${data.processedCount} dòng dữ liệu biểu thuế.`);
      await loadTax();
    } catch {
      setErrorMsg('Dữ liệu JSON/lô nhập không hợp lệ. Vui lòng kiểm tra lại cú pháp.');
    }
  };

  const toggleCountry = (code: string) => {
    setNewCountries((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                ADMIN PORTAL
              </span>
              <span className="text-xs font-medium text-emerald-700">
                {me ? `${me.email} (${me.role})` : 'Đang tải...'}
              </span>
            </div>
            <h1 className="mt-1 text-lg font-bold">Quản trị hệ thống, Quota & CMS Biểu thuế</h1>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <a
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Trang tra cứu
            </a>
            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {/* Tabs */}
        <div className="mb-6 flex gap-2 border-b border-slate-200 pb-3">
          <button
            onClick={() => setActiveTab('users')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === 'users'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            1. Người dùng, Quota & Công nợ
          </button>
          <button
            onClick={() => setActiveTab('tax')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === 'tax'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            2. CMS Biểu thuế (VN / CN)
          </button>
          <button
            onClick={() => setActiveTab('import')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === 'import'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            3. Khung Import dữ liệu (Excel/Batch)
          </button>
        </div>

        {message && (
          <div className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
            {message}
          </div>
        )}
        {errorMsg && (
          <div className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {/* TAB 1: USERS & BILLING */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleCreateUser}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="text-base font-bold">Tạo tài khoản mới</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Email</label>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="user@company.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Họ tên</label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Tên khách hàng / nhân viên"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Mật khẩu</label>
                    <input
                      type="text"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Vai trò</label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as 'USER_L2' | 'ADMIN_L1')}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="USER_L2">USER_L2</option>
                      {me?.role === 'SUPER_ADMIN' && <option value="ADMIN_L1">ADMIN_L1</option>}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Quota ban đầu</label>
                    <input
                      type="number"
                      value={newQuota}
                      onChange={(e) => setNewQuota(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3 text-xs font-medium">
                    <span>Thị trường:</span>
                    {['VN', 'CN'].map((c) => (
                      <label key={c} className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={newCountries.includes(c)}
                          onChange={() => toggleCountry(c)}
                        />
                        {c}
                      </label>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span>Hạn dùng (ngày):</span>
                    <input
                      type="number"
                      value={newDays}
                      onChange={(e) => setNewDays(Number(e.target.value))}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Tạo tài khoản
                </button>
              </form>

              <form
                onSubmit={handleBillingSubmit}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="text-base font-bold">Cấp Quota, Gia hạn & Ghi sổ công nợ</h2>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Chọn tài khoản</label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.email} — {u.role} (Quota: {u.quotaUsed}/{u.quotaTotal})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Cộng/trừ Quota</label>
                    <input
                      type="number"
                      value={quotaDelta}
                      onChange={(e) => setQuotaDelta(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Gia hạn (ngày)</label>
                    <input
                      type="number"
                      value={daysDelta}
                      onChange={(e) => setDaysDelta(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Số tiền (VND)</label>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Tên gói / đợt</label>
                    <input
                      type="text"
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Ghi chú công nợ</label>
                    <input
                      type="text"
                      value={billingNote}
                      onChange={(e) => setBillingNote(e.target.value)}
                      placeholder="VD: Thu tiền tháng 11 / Công nợ"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Cập nhật & Lưu BillingLedger
                </button>
              </form>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tài khoản</th>
                    <th className="px-4 py-3 font-semibold">Vai trò</th>
                    <th className="px-4 py-3 font-semibold">Trạng thái</th>
                    <th className="px-4 py-3 font-semibold">Thị trường</th>
                    <th className="px-4 py-3 font-semibold">Quota (Đã dùng/Tổng)</th>
                    <th className="px-4 py-3 font-semibold">Hạn dùng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{u.email}</div>
                        <div className="text-slate-500">{u.fullName || '—'}</div>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold">{u.role}</td>
                      <td className="px-4 py-3">{u.status}</td>
                      <td className="px-4 py-3">{(u.allowedCountries || []).join(', ') || 'ALL'}</td>
                      <td className="px-4 py-3 font-semibold">
                        {u.quotaUsed} / {u.quotaTotal}
                      </td>
                      <td className="px-4 py-3">
                        {u.validUntil ? new Date(u.validUntil).toLocaleDateString('vi-VN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: CMS TAX */}
        {activeTab === 'tax' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveTax}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-base font-bold">Thêm / Cập nhật mã HS & Biểu thuế</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Quốc gia</label>
                  <select
                    value={taxCountry}
                    onChange={(e) => setTaxCountry(e.target.value as 'VN' | 'CN')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="VN">Việt Nam (VN)</option>
                    <option value="CN">Trung Quốc (CN)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Chiều</label>
                  <select
                    value={taxDirection}
                    onChange={(e) => setTaxDirection(e.target.value as 'IMPORT' | 'EXPORT')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="IMPORT">IMPORT</option>
                    <option value="EXPORT">EXPORT</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Mã HS</label>
                  <input
                    type="text"
                    required
                    value={hsCode}
                    onChange={(e) => setHsCode(e.target.value)}
                    placeholder="VD: 09012110"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Đơn vị tính</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Mô tả hàng hóa</label>
                <input
                  type="text"
                  required
                  value={descriptionVi}
                  onChange={(e) => setDescriptionVi(e.target.value)}
                  placeholder="Tên hàng hóa tiếng Việt / tiếng Trung"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Thuế MFN (%)</label>
                  <input
                    type="text"
                    value={mfnRate}
                    onChange={(e) => setMfnRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Thuế VAT (%)</label>
                  <input
                    type="text"
                    value={vatRate}
                    onChange={(e) => setVatRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">FTA Rates (JSON)</label>
                  <input
                    type="text"
                    value={ftaJson}
                    onChange={(e) => setFtaJson(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Lưu biểu thuế
              </button>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Quốc gia</th>
                    <th className="px-4 py-3 font-semibold">Mã HS</th>
                    <th className="px-4 py-3 font-semibold">Mô tả</th>
                    <th className="px-4 py-3 font-semibold">Biểu thuế</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {taxItems.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 font-semibold">{item.countryCode}</td>
                      <td className="px-4 py-3 font-mono font-bold">{item.hsCode}</td>
                      <td className="px-4 py-3">{item.descriptionVi}</td>
                      <td className="px-4 py-3">
                        {item.taxRates.map((r) => (
                          <span key={r.id} className="mr-3 inline-block">
                            [{r.direction}] MFN: {r.mfnRate ?? '—'}% · VAT: {r.vatRate ?? '—'}%
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: EXCEL IMPORT */}
        {activeTab === 'import' && (
          <div className="space-y-6">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Import biểu thuế từ file Excel (.xlsx / .csv)</h2>
                  <p className="text-xs text-slate-500">
                    Hỗ trợ cập nhật đè (upsert) theo cặp Quốc gia + Mã HS + Chiều XNK.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSampleExcel}
                  className="rounded-lg border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  ↓ Tải file Excel mẫu (.xlsx)
                </button>
              </div>

              <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleExcelFileUpload}
                  className="mx-auto block text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
                />
                <p className="mt-2 text-xs text-slate-500">
                  Các cột chuẩn: <code>countryCode</code>, <code>direction</code>, <code>hsCode</code>,{' '}
                  <code>descriptionVi</code>, <code>unit</code>, <code>exportRate</code>,{' '}
                  <code>mfnRate</code>, <code>vatRate</code>, <code>ftaRates</code>
                </p>
              </div>

              {excelRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Xem trước file: <strong>{excelFileName}</strong> ({excelRows.length} dòng)
                    </span>
                    <button
                      type="button"
                      disabled={importingExcel}
                      onClick={handleConfirmExcelImport}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {importingExcel
                        ? 'Đang import...'
                        : `Xác nhận Import ${excelRows.length} dòng`}
                    </button>
                  </div>

                  <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 border-b border-slate-200 bg-slate-100 text-slate-700">
                        <tr>
                          <th className="px-3 py-2">Quốc gia</th>
                          <th className="px-3 py-2">Chiều</th>
                          <th className="px-3 py-2">Mã HS</th>
                          <th className="px-3 py-2">Mô tả hàng hóa</th>
                          <th className="px-3 py-2">MFN (%)</th>
                          <th className="px-3 py-2">VAT (%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {excelRows.slice(0, 20).map((r, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-semibold">{String(r.countryCode || '')}</td>
                            <td className="px-3 py-2">{String(r.direction || '')}</td>
                            <td className="px-3 py-2 font-mono">{String(r.hsCode || '')}</td>
                            <td className="px-3 py-2">{String(r.descriptionVi || '')}</td>
                            <td className="px-3 py-2">{String(r.mfnRate ?? '')}</td>
                            <td className="px-3 py-2">{String(r.vatRate ?? '')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleBulkImport}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h3 className="text-sm font-bold text-slate-700">Hoặc dán nhanh dữ liệu JSON</h3>
              <textarea
                rows={6}
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
              >
                Import từ JSON
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}