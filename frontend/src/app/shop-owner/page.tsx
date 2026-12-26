'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, RefreshCw, Store } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { getSocket } from '@/lib/socket';
import type {
  OrderDto,
  OrderStatus,
  OrderStatusChangedEvent,
  TimeSlotDto,
} from '@/types/api';
import { SlotManagerGrid } from '@/components/SlotManagerGrid';

type OrderTab = 'WAITING' | 'IN_SHOP' | 'READY' | 'DONE';

function formatVnd(amount: number) {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export default function ShopOwnerPage() {
  const { user } = useAuthStore();
  const [slots, setSlots] = useState<TimeSlotDto[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [shopName, setShopName] = useState<string>('Tiệm giặt của bạn');
  const [tab, setTab] = useState<OrderTab>('IN_SHOP');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingSlotId, setUpdatingSlotId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [weightEdits, setWeightEdits] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashboard, ordersRes] = await Promise.all([
        apiFetch<{
          shop: { id: string; name: string };
          slots: TimeSlotDto[];
        }>('/shop-owner/dashboard'),
        apiFetch<{ orders: OrderDto[] }>('/shop-owner/orders'),
      ]);
      setShopName(dashboard.shop.name);
      setSlots(dashboard.slots);
      setOrders(ordersRes.orders);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không tải được dữ liệu chủ tiệm'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'SHOP_OWNER') {
      loadData();
    } else {
      setLoading(false);
    }
  }, [loadData, user?.role]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !user?.shopId) return;
    socket.emit('join', { room: `shop:${user.shopId}` });

    function handleOrderChanged(payload: OrderStatusChangedEvent) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === payload.orderId
            ? {
                ...o,
                status: payload.status,
                actualWeightKg: payload.actualWeightKg ?? o.actualWeightKg,
                totalAmount: payload.totalAmount ?? o.totalAmount,
              }
            : o
        )
      );
    }

    socket.on('order:status_changed', handleOrderChanged);
    return () => {
      socket.off('order:status_changed', handleOrderChanged);
    };
  }, [user?.shopId]);

  async function handleUpdateMaxSlots(slot: TimeSlotDto, nextMaxSlots: number) {
    setUpdatingSlotId(slot.id);
    setError(null);
    try {
      const res = await apiFetch<{ slot: TimeSlotDto }>('/shop-owner/slots', {
        method: 'PUT',
        body: JSON.stringify({
          date: slot.date,
          shift: slot.shift,
          maxSlots: nextMaxSlots,
        }),
      });
      setSlots((prev) =>
        prev.map((s) => (s.id === slot.id ? res.slot : s))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cập nhật slot thất bại');
    } finally {
      setUpdatingSlotId(null);
    }
  }

  async function handleUpdateOrderStatus(
    order: OrderDto,
    nextStatus: OrderStatus
  ) {
    setBusyOrderId(order.id);
    setError(null);
    try {
      const rawWeight = weightEdits[order.id];
      const parsedWeight =
        rawWeight !== undefined && rawWeight !== ''
          ? Number(rawWeight)
          : undefined;
      const body: { status: OrderStatus; actualWeightKg?: number } = {
        status: nextStatus,
      };
      if (
        nextStatus === 'WASHING' &&
        parsedWeight !== undefined &&
        Number.isFinite(parsedWeight) &&
        parsedWeight > 0
      ) {
        body.actualWeightKg = parsedWeight;
      }

      const res = await apiFetch<{ order: OrderDto }>(
        `/shop-owner/orders/${order.id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify(body),
        }
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? res.order : o))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Cập nhật trạng thái đơn thất bại'
      );
    } finally {
      setBusyOrderId(null);
    }
  }

  if (user?.role !== 'SHOP_OWNER') {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
        <Store className="mx-auto h-8 w-8 text-amber-600" />
        <h1 className="mt-2 text-base font-bold">Khu vực dành cho Chủ tiệm</h1>
        <p className="mt-1 text-xs text-amber-800">
          Vui lòng đăng nhập tài khoản Chủ tiệm hoặc bấm{' '}
          <strong>Chủ tiệm</strong> trên thanh Demo phía trên.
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

  const filteredOrders = orders.filter((o) => {
    if (tab === 'WAITING')
      return o.status === 'PENDING_PICKUP' || o.status === 'PICKUP_ASSIGNED';
    if (tab === 'IN_SHOP')
      return o.status === 'PICKED_UP' || o.status === 'WASHING';
    if (tab === 'READY')
      return (
        o.status === 'READY_FOR_RETURN' || o.status === 'DELIVERING_RETURN'
      );
    return o.status === 'COMPLETED' || o.status === 'CANCELLED';
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Quản lý tiệm — {shopName}
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Điều chỉnh hạn mức slot theo ca và cập nhật tiến độ xử lý đơn hàng.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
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

      {/* Slot manager */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          Hạn mức nhận đơn theo ca
        </h2>
        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : (
          <SlotManagerGrid
            slots={slots}
            updatingSlotId={updatingSlotId}
            onUpdateMaxSlots={handleUpdateMaxSlots}
          />
        )}
      </section>

      {/* Order tabs */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'WAITING', label: 'Chờ lấy' },
              { id: 'IN_SHOP', label: 'Đang tại tiệm' },
              { id: 'READY', label: 'Chờ ship trả' },
              { id: 'DONE', label: 'Hoàn tất' },
            ] as Array<{ id: OrderTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-sky-500 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-xs text-slate-500">
            Không có đơn hàng nào ở mục này.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {order.code}{' '}
                      <span className="font-normal text-slate-500">
                        · {order.service?.name ?? 'Dịch vụ'}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Địa chỉ: {order.pickupAddress} · Ước tính{' '}
                      {order.estimatedWeightKg} kg
                      {order.actualWeightKg !== null
                        ? ` · Thực tế ${order.actualWeightKg} kg`
                        : ''}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-sky-700">
                    {formatVnd(order.totalAmount)}
                  </span>
                </div>

                {order.status === 'PICKED_UP' && (
                  <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                    <label className="text-xs font-medium text-slate-700">
                      Chốt lại số kg thực tế (nếu lệch)
                      <input
                        type="number"
                        step={0.1}
                        min={0.1}
                        value={
                          weightEdits[order.id] ??
                          String(order.actualWeightKg ?? order.estimatedWeightKg)
                        }
                        onChange={(e) =>
                          setWeightEdits((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        className="mt-1 block w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm outline-none focus:border-sky-400 focus:bg-white"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => handleUpdateOrderStatus(order, 'WASHING')}
                      className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
                    >
                      Xác nhận nhận đồ &amp; Bắt đầu giặt
                    </button>
                  </div>
                )}

                {order.status === 'WASHING' && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() =>
                        handleUpdateOrderStatus(order, 'READY_FOR_RETURN')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-600 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Báo giặt xong (Chờ ship trả)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
