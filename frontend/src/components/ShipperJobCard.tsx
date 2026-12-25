'use client';

import { useState } from 'react';
import { CheckCircle2, MapPin, Package, Truck } from 'lucide-react';
import type { OrderDto } from '@/types/api';

function formatVnd(amount: number) {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export interface ShipperJobCardProps {
  order: OrderDto;
  mode: 'available' | 'my';
  busy: boolean;
  onAcceptPickup: (orderId: string) => void;
  onConfirmPickup: (
    orderId: string,
    payload: { actualWeightKg: number; pickupNote?: string }
  ) => void;
  onAcceptReturn: (orderId: string) => void;
  onCompleteReturn: (orderId: string) => void;
}

export function ShipperJobCard({
  order,
  mode,
  busy,
  onAcceptPickup,
  onConfirmPickup,
  onAcceptReturn,
  onCompleteReturn,
}: ShipperJobCardProps) {
  const [weight, setWeight] = useState<string>(
    String(order.actualWeightKg ?? order.estimatedWeightKg ?? 3)
  );
  const [note, setNote] = useState<string>(order.pickupNote ?? '');

  const parsedWeight = Number(weight);
  const validWeight = Number.isFinite(parsedWeight) && parsedWeight > 0;
  const isPickupJob =
    order.status === 'PENDING_PICKUP' || order.status === 'PICKUP_ASSIGNED';
  const isReturnJob =
    order.status === 'READY_FOR_RETURN' || order.status === 'DELIVERING_RETURN';

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            {isPickupJob ? (
              <Package className="h-4 w-4" />
            ) : (
              <Truck className="h-4 w-4" />
            )}
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">
              {order.code}{' '}
              <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {isPickupJob ? 'Lấy đồ' : 'Trả đồ'}
              </span>
            </p>
            <p className="text-xs text-slate-500">
              {order.shop?.name ?? 'Tiệm giặt'} · {order.distanceKm.toFixed(1)}{' '}
              km
            </p>
          </div>
        </div>
        <span className="text-sm font-bold text-sky-700">
          Ship {formatVnd(order.shippingFee)}
        </span>
      </div>

      <div className="mt-3 space-y-1 text-xs text-slate-600">
        <p className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>
            Trọ: <strong className="text-slate-800">{order.pickupAddress}</strong>
          </span>
        </p>
        {order.shop?.address && (
          <p className="pl-5 text-slate-500">Tiệm: {order.shop.address}</p>
        )}
        <p className="pl-5">
          Khối lượng: ước tính {order.estimatedWeightKg} kg
          {order.actualWeightKg !== null
            ? ` · thực tế ${order.actualWeightKg} kg`
            : ''}
        </p>
      </div>

      {/* Payment indicator on return job */}
      {isReturnJob && (
        <div className="mt-3">
          {order.paymentStatus === 'PAID' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Đã thanh toán QR — chỉ cần giao đồ
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              Thu tiền mặt COD: {formatVnd(order.totalAmount)}
            </span>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 border-t border-slate-100 pt-3">
        {mode === 'available' && order.status === 'PENDING_PICKUP' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAcceptPickup(order.id)}
            className="w-full rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
          >
            Nhận cuốc lấy đồ
          </button>
        )}

        {mode === 'available' && order.status === 'READY_FOR_RETURN' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAcceptReturn(order.id)}
            className="w-full rounded-xl bg-teal-500 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-600 disabled:opacity-60"
          >
            Nhận cuốc trả đồ
          </button>
        )}

        {mode === 'my' && order.status === 'PICKUP_ASSIGNED' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-700">
                Cân nặng thực tế (kg)
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-400 focus:bg-white"
                />
              </label>
              <label className="text-xs font-medium text-slate-700">
                Ghi chú đồ (tùy chọn)
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Vd: 2 áo sơ mi trắng"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-400 focus:bg-white"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={busy || !validWeight}
              onClick={() =>
                onConfirmPickup(order.id, {
                  actualWeightKg: parsedWeight,
                  pickupNote: note.trim() || undefined,
                })
              }
              className="w-full rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Xác nhận đã lấy đồ
            </button>
          </div>
        )}

        {mode === 'my' && order.status === 'DELIVERING_RETURN' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onCompleteReturn(order.id)}
            className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {order.paymentStatus === 'PAID'
              ? 'Xác nhận đã giao trả đồ'
              : `Xác nhận đã giao & thu ${formatVnd(order.totalAmount)}`}
          </button>
        )}
      </div>
    </article>
  );
}
