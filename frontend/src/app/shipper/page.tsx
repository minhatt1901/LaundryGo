'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw, Truck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { getSocket } from '@/lib/socket';
import type { OrderDto, ShipperJobAvailableEvent } from '@/types/api';
import { ShipperJobCard } from '@/components/ShipperJobCard';

export default function ShipperPage() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<'available' | 'my'>('available');
  const [availableJobs, setAvailableJobs] = useState<OrderDto[]>([]);
  const [myJobs, setMyJobs] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [availRes, myRes] = await Promise.all([
        apiFetch<{ jobs: OrderDto[] }>('/shipper/jobs'),
        apiFetch<{ jobs: OrderDto[] }>('/shipper/my-jobs'),
      ]);
      setAvailableJobs(availRes.jobs);
      setMyJobs(myRes.jobs);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không tải được danh sách cuốc ship'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'SHIPPER') {
      loadJobs();
    } else {
      setLoading(false);
    }
  }, [loadJobs, user?.role]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || user?.role !== 'SHIPPER') return;
    socket.emit('join', { room: 'shippers:pool' });

    function handleNewJob(_payload: ShipperJobAvailableEvent) {
      loadJobs();
    }

    socket.on('shipper:job_available', handleNewJob);
    return () => {
      socket.off('shipper:job_available', handleNewJob);
    };
  }, [loadJobs, user?.role]);

  async function runAction(orderId: string, path: string, body?: object) {
    setBusyId(orderId);
    setError(null);
    try {
      await apiFetch(path, {
        method: 'PATCH',
        body: body ? JSON.stringify(body) : undefined,
      });
      await loadJobs();
      if (path.includes('accept-')) {
        setTab('my');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại');
    } finally {
      setBusyId(null);
    }
  }

  if (user?.role !== 'SHIPPER') {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
        <Truck className="mx-auto h-8 w-8 text-amber-600" />
        <h1 className="mt-2 text-base font-bold">Khu vực dành cho Shipper</h1>
        <p className="mt-1 text-xs text-amber-800">
          Vui lòng đăng nhập tài khoản Shipper hoặc bấm{' '}
          <strong>Shipper</strong> trên thanh Demo phía trên.
        </p>
        <Link
          href="/login"
          className="mt-3 inline-block rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  const activeList = tab === 'available' ? availableJobs : myJobs;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Hàng đợi giao nhận Shipper
          </h1>
          <p className="text-xs text-slate-500">
            Nhận cuốc lấy đồ, cân thực tế tại trọ và giao trả đồ sạch.
          </p>
        </div>
        <button
          type="button"
          onClick={loadJobs}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Làm mới
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setTab('available')}
          className={`rounded-xl py-2 text-xs font-semibold transition sm:text-sm ${
            tab === 'available'
              ? 'bg-sky-500 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Cuốc khả dụng ({availableJobs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('my')}
          className={`rounded-xl py-2 text-xs font-semibold transition sm:text-sm ${
            tab === 'my'
              ? 'bg-sky-500 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Đơn của tôi ({myJobs.length})
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : activeList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-xs text-slate-500">
          {tab === 'available'
            ? 'Hiện chưa có cuốc lấy/trả đồ mới.'
            : 'Bạn chưa giữ cuốc nào.'}
        </div>
      ) : (
        <div className="space-y-3">
          {activeList.map((order) => (
            <ShipperJobCard
              key={order.id}
              order={order}
              mode={tab}
              busy={busyId === order.id}
              onAcceptPickup={(id) =>
                runAction(id, `/shipper/orders/${id}/accept-pickup`)
              }
              onConfirmPickup={(id, payload) =>
                runAction(id, `/shipper/orders/${id}/confirm-pickup`, payload)
              }
              onAcceptReturn={(id) =>
                runAction(id, `/shipper/orders/${id}/accept-return`)
              }
              onCompleteReturn={(id) =>
                runAction(id, `/shipper/orders/${id}/complete-return`)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
