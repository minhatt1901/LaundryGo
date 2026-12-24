'use client';

import Link from 'next/link';
import { LogOut, WashingMachine } from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { DemoRoleSwitcher } from './DemoRoleSwitcher';

export function AppHeader() {
  const { user, clearAuth } = useAuthStore();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold text-slate-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-teal-500 text-white">
            <WashingMachine className="h-5 w-5" />
          </span>
          <span className="text-lg tracking-tight">LaundryGo</span>
        </Link>

        <nav className="hidden items-center gap-4 text-sm font-medium text-slate-600 md:flex">
          <Link href="/" className="hover:text-sky-600">
            Tìm tiệm
          </Link>
          <Link href="/orders" className="hover:text-sky-600">
            Đơn của tôi
          </Link>
          {user?.role === 'SHOP_OWNER' && (
            <Link href="/shop-owner" className="hover:text-sky-600">
              Chủ tiệm
            </Link>
          )}
          {user?.role === 'SHIPPER' && (
            <Link href="/shipper" className="hover:text-sky-600">
              Shipper
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <DemoRoleSwitcher />
          {user ? (
            <button
              type="button"
              onClick={clearAuth}
              title={`Đăng xuất (${user.fullName})`}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600"
            >
              Đăng nhập
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
