'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import type { Role } from '@/types/api';

const ROLE_OPTIONS: Array<{ role: Role; label: string; route: string }> = [
  { role: 'CUSTOMER', label: 'Khách', route: '/' },
  { role: 'SHOP_OWNER', label: 'Chủ tiệm', route: '/shop-owner' },
  { role: 'SHIPPER', label: 'Shipper', route: '/shipper' },
];

export function DemoRoleSwitcher() {
  const router = useRouter();
  const { user, demoLogin } = useAuthStore();
  const [loadingRole, setLoadingRole] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (process.env.NEXT_PUBLIC_ENABLE_DEMO_AUTH !== 'true') {
    return null;
  }

  async function handleSwitch(role: Role, route: string) {
    setError(null);
    setLoadingRole(role);
    try {
      await demoLogin(role);
      router.push(route);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Lỗi chuyển tài khoản demo'
      );
    } finally {
      setLoadingRole(null);
    }
  }

  return (
    <div className="flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 p-1 text-xs">
      <span className="hidden px-2 font-medium text-sky-700 sm:inline">
        Demo:
      </span>
      {ROLE_OPTIONS.map((opt) => {
        const active = user?.role === opt.role;
        return (
          <button
            key={opt.role}
            type="button"
            disabled={loadingRole !== null}
            onClick={() => handleSwitch(opt.role, opt.route)}
            className={`rounded-full px-2.5 py-1 font-medium transition ${
              active
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-slate-600 hover:bg-white hover:text-sky-600'
            }`}
          >
            {loadingRole === opt.role ? '...' : opt.label}
          </button>
        );
      })}
      {error && (
        <span className="ml-1 text-[11px] text-rose-600" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
