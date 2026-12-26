'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  QrCode,
  Star,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { OrderDto, OrderStatusChangedEvent } from '@/types/api';
import { OrderStepper } from '@/components/OrderStepper';
import { MockQrModal } from '@/components/MockQrModal';
import { ReviewForm } from '@/components/ReviewForm';

function formatVnd(amount: number) {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [qrOpen, setQrOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ order: OrderDto }>(`/orders/${params.id}`);
      setOrder(res.order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không tải được thông tin đơn hàng'
      );
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !params.id) return;

    socket.emit('join', { room: `order:${params.id}` });

    function handleStatusChanged(payload: OrderStatusChangedEvent) {
      if (payload.orderId !== params.id) return;
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              status: payload.status,
              actualWeightKg: payload.actualWeightKg ?? prev.actualWeightKg,
              totalAmount: payload.totalAmount ?? prev.totalAmount,
              paymentStatus: payload.paymentStatus ?? prev.paymentStatus,
              updatedAt: payload.updatedAt,
            }
          : prev
      );
    }

    socket.on('order:status_changed', handleStatusChanged);
    return () => {
      socket.off('order:status_changed', handleStatusChanged);
    };
  }, [params.id]);

  async function handleMockPay() {
    if (!order) return;
    setActionError(null);
    setPaying(true);
    try {
      const res = await apiFetch<{ order: OrderDto }>(
        `/orders/${order.id}/mock-pay`,
        { method: 'PATCH' }
      );
      setOrder(res.order);
      setQrOpen(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Thanh toán QR thất bại'
      );
    } finally {
      setPaying(false);
    }
  }

  async function handleCancel() {
    if (!order) return;
    setActionError(null);
    setCancelling(true);
    try {
      const res = await apiFetch<{ order: OrderDto }>(
        `/orders/${order.id}/cancel`,
        { method: 'PATCH' }
      );
      setOrder(res.order);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Hủy đơn thất bại');
    } finally {
      setCancelling(false);
    }
  }

  async function handleReview(data: { rating: number; comment: string }) {
    if (!order) return;
    setActionError(null);
    setReviewing(true);
    try {
      const res = await apiFetch<{ order?: OrderDto; review: OrderDto['review'] }>(
        `/orders/${order.id}/review`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      );
      setOrder((prev) =>
        prev ? { ...prev, review: res.review ?? prev.review } : prev
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gửi đánh giá thất bại'
      );
    } finally {
      setReviewing(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-white" />
        <div className="h-48 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          <span>{error ?? 'Không tìm thấy đơn hàng.'}</span>
        </div>
      </div>
    );
  }

  const canPayQr =
    order.paymentMethod === 'MOCK_QR' &&
    order.paymentStatus === 'UNPAID' &&
    order.actualWeightKg !== null &&
    order.status !== 'COMPLETED' &&
    order.status !== 'CANCELLED';

  const canCancel =
    order.status === 'PENDING_PICKUP' || order.status === 'PICKUP_ASSIGNED';

  return (
    <div className="space-y-5">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-sky-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Đơn của tôi
      </Link>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{order.code}</h1>
            <p className="text-xs text-slate-500">
              {order.shop?.name ?? 'Tiệm giặt'} · {order.service?.name ?? 'Dịch vụ'}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              order.paymentStatus === 'PAID'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {order.paymentStatus === 'PAID' && (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            {order.paymentStatus === 'PAID'
              ? 'Đã thanh toán'
              : 'Chưa thanh toán'}
          </span>
        </div>

        <div className="mt-5">
          <OrderStepper status={order.status} />
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700"
        >
          {actionError}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm sm:text-sm">
          <h2 className="font-bold text-slate-900">Thông tin giao nhận</h2>
          <p className="text-slate-600">
            Địa chỉ: <span className="text-slate-900">{order.pickupAddress}</span>
          </p>
          <p className="text-slate-600">
            Khối lượng ước tính:{' '}
            <span className="font-semibold text-slate-900">
              {order.estimatedWeightKg} kg
            </span>
          </p>
          <p className="text-slate-600">
            Khối lượng thực tế:{' '}
            <span className="font-semibold text-sky-700">
              {order.actualWeightKg !== null
                ? `${order.actualWeightKg} kg`
                : 'Chờ shipper cân đồ'}
            </span>
          </p>
          {order.pickupNote && (
            <p className="text-slate-600">
              Ghi chú: <span className="text-slate-900">{order.pickupNote}</span>
            </p>
          )}
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm sm:text-sm">
          <h2 className="font-bold text-slate-900">Chi phí & Thanh toán</h2>
          <div className="flex justify-between text-slate-600">
            <span>Phí ship 2 chiều</span>
            <span>{formatVnd(order.shippingFee)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Phương thức</span>
            <span>
              {order.paymentMethod === 'MOCK_QR'
                ? 'QR giả lập'
                : 'Tiền mặt (COD)'}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
            <span>Tổng tiền</span>
            <span className="text-sky-600">{formatVnd(order.totalAmount)}</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {canPayQr && (
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-600"
              >
                <QrCode className="h-4 w-4" />
                Thanh toán QR ({formatVnd(order.totalAmount)})
              </button>
            )}

            {canCancel && (
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancel}
                className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
              >
                {cancelling ? 'Đang hủy...' : 'Hủy đơn & hoàn slot'}
              </button>
            )}
          </div>
        </div>
      </section>

      {order.status === 'COMPLETED' && !order.review && (
        <ReviewForm submitting={reviewing} onSubmit={handleReview} />
      )}

      {order.review && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
          <div className="flex items-center gap-1.5 font-bold text-emerald-800">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            Bạn đã đánh giá {order.review.rating}/5 sao
          </div>
          {order.review.comment && (
            <p className="mt-1 text-xs text-slate-700">{order.review.comment}</p>
          )}
        </div>
      )}

      <MockQrModal
        open={qrOpen}
        orderCode={order.code}
        amount={order.totalAmount}
        submitting={paying}
        onClose={() => setQrOpen(false)}
        onConfirm={handleMockPay}
      />
    </div>
  );
}
