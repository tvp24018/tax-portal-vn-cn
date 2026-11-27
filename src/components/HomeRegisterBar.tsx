'use client';

import React from 'react';
import Link from 'next/link';

export default function HomeRegisterBar() {
  return (
    <header className="w-full bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-slate-900 shrink-0" />
          <span className="text-sm font-semibold text-slate-900 truncate">
            Cổng tra cứu thuế xuất nhập khẩu &amp; mã HS
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/register"
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white hover:bg-slate-800 transition"
          >
            Đăng ký
          </Link>
          <Link
            href="/admin"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            Admin
          </Link>
        </div>
      </div>
    </header>
  );
}