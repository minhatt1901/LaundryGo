'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Package } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type { OrderDto, OrderStatus } from '@/types/api';

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PICKUP: 'Chờ lấy đồ',
  PICKUP_ASSIGNED: 'Shipper đang đến',
  PICKED_UP: 'Đã lấy & cân đồ',
  WASHING: 'Đang giặt',
  READY_FOR_RETURN: 'Giặt xong',
  DELIVERING_RETURN: 'Đang giao trả',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
};

function formatVnd(amount: number) {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export default function OrdersListPage() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ orders: OrderDto[] }>('/orders/my')
      .then((res) => setOrders(res.orders))
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Vui lòng đăng nhập để xem đơn'
        )
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Đơn giặt của tôi</h1>

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p>{error}</p>
          <Link
            href="/login"
            className="mt-2 inline-block font-semibold text-sky-700 underline"
          >
            Đăng nhập ngay →
          </Link>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Package className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Bạn chưa có đơn giặt nào
          </p>
          <Link
            href="/"
            className="mt-3 inline-flex items-center gap-1 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600"
          >
            Tìm tiệm còn slot <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-sky-300 hover:shadow-md"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {order.code}{' '}
                  <span className="font-normal text-slate-500">
                    · {order.shop?.name ?? 'Tiệm giặt'}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {order.actualWeightKg ?? order.estimatedWeightKg} kg ·{' '}
                  {order.paymentMethod === 'MOCK_QR' ? 'QR giả lập' : 'COD'} (
                  {order.paymentStatus === 'PAID' ? 'Đã TT' : 'Chưa TT'})
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                  {STATUS_LABEL[order.status]}
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {formatVnd(order.totalAmount)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
