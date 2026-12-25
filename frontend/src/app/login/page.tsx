'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, LogIn } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import type { AuthResponse } from '@/types/api';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuth(res.token, res.user);
      if (res.user.role === 'SHOP_OWNER') router.push('/shop-owner');
      else if (res.user.role === 'SHIPPER') router.push('/shipper');
      else router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h1 className="text-xl font-bold text-slate-900">Đăng nhập LaundryGo</h1>
          <p className="mt-1 text-xs text-slate-500">
            Mỗi tab trình duyệt lưu phiên riêng biệt để dễ demo 3 vai trò.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="customer@laundrygo.demo"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-sky-400 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mật khẩu
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-sky-400 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Chưa có tài khoản khách hàng?{' '}
          <Link href="/register" className="font-semibold text-sky-600 hover:underline">
            Đăng ký ngay
          </Link>
        </p>

        <div className="mt-5 rounded-xl border border-sky-100 bg-sky-50/70 p-3 text-[11px] text-slate-600">
          <p className="font-semibold text-sky-800">Tài khoản demo (mật khẩu: password123)</p>
          <ul className="mt-1 space-y-0.5">
            <li>• Khách hàng: <code>customer@laundrygo.demo</code></li>
            <li>• Chủ tiệm: <code>owner@laundrygo.demo</code></li>
            <li>• Shipper: <code>shipper@laundrygo.demo</code></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
