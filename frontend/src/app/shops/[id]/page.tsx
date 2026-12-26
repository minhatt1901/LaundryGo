'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Clock,
  MapPin,
  Phone,
  Star,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import type {
  OrderDto,
  PaymentMethod,
  Shift,
  ShopDetailDto,
} from '@/types/api';
import { SlotBadge } from '@/components/SlotBadge';
import { ShopCard } from '@/components/ShopCard';

const SHIFT_LABELS: Record<Shift, string> = {
  MORNING: 'Sáng (08:00–12:00)',
  AFTERNOON: 'Chiều (13:00–17:00)',
  EVENING: 'Tối (18:00–21:00)',
};

function formatVnd(amount: number) {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export default function ShopDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();

  const initialDate = searchParams.get('date') ?? '';
  const initialShift = (searchParams.get('shift') as Shift | null) ?? '';

  const [detail, setDetail] = useState<ShopDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [estimatedWeightKg, setEstimatedWeightKg] = useState<number>(3);
  const [pickupAddress, setPickupAddress] = useState(
    user?.defaultAddress ?? '123 Lý Thường Kiệt, Quận 10, TP.HCM'
  );
  const [pickupNote, setPickupNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (initialDate) qs.set('date', initialDate);
      if (initialShift) qs.set('shift', initialShift);
      qs.set('lat', String(user?.lat ?? 10.772));
      qs.set('lng', String(user?.lng ?? 106.658));

      const res = await apiFetch<ShopDetailDto>(
        `/shops/${params.id}?${qs.toString()}`
      );
      setDetail(res);
      if (res.services.length > 0) setSelectedServiceId(res.services[0].id);
      const preferred =
        res.slots.find(
          (s) =>
            (!initialDate || s.date === initialDate) &&
            (!initialShift || s.shift === initialShift)
        ) ??
        res.slots.find((s) => s.availableSlots > 0) ??
        res.slots[0];
      if (preferred) setSelectedSlotId(preferred.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không tải được thông tin tiệm'
      );
    } finally {
      setLoading(false);
    }
  }, [initialDate, initialShift, params.id, user?.lat, user?.lng]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const selectedSlot = useMemo(
    () => detail?.slots.find((s) => s.id === selectedSlotId) ?? null,
    [detail?.slots, selectedSlotId]
  );

  const selectedService = useMemo(
    () => detail?.services.find((s) => s.id === selectedServiceId) ?? null,
    [detail?.services, selectedServiceId]
  );

  const estimatedShipping = 10000;
  const billableQty = selectedService
    ? Math.max(estimatedWeightKg, selectedService.minQuantity)
    : estimatedWeightKg;
  const estimatedLaundryCost = selectedService
    ? Math.round(billableQty * selectedService.price)
    : 0;
  const estimatedTotal = estimatedLaundryCost + estimatedShipping;

  const isSelectedSlotFull = (selectedSlot?.availableSlots ?? 0) <= 0;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }
    if (!detail || !selectedSlot || !selectedService) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: OrderDto }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          shopId: detail.shop.id,
          timeSlotId: selectedSlot.id,
          serviceId: selectedService.id,
          pickupAddress: pickupAddress.trim(),
          pickupLat: user.lat ?? 10.772,
          pickupLng: user.lng ?? 106.658,
          estimatedWeightKg,
          paymentMethod,
          pickupNote: pickupNote.trim() || undefined,
        }),
      });
      router.push(`/orders/${res.order.id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Đặt đơn thất bại, vui lòng thử lại'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-white" />
        <div className="h-64 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          <span>{error ?? 'Không tìm thấy tiệm giặt.'}</span>
        </div>
        <Link href="/" className="inline-flex items-center gap-1 font-semibold underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-sky-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại tìm tiệm
      </Link>

      {/* Shop header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {detail.shop.name}
            </h1>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 sm:text-sm">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 text-slate-400" />
                {detail.shop.address}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="h-4 w-4 text-slate-400" />
                {detail.shop.phone}
              </span>
              <span className="inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {detail.shop.ratingAvg.toFixed(1)} ({detail.shop.ratingCount}{' '}
                đánh giá)
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-4 w-4 text-slate-400" />
                Trả sau ~{detail.shop.turnaroundHours} giờ
              </span>
            </div>
            {detail.shop.description && (
              <p className="mt-2 text-xs text-slate-500 sm:text-sm">
                {detail.shop.description}
              </p>
            )}
          </div>
          {selectedSlot && (
            <SlotBadge
              availableSlots={selectedSlot.availableSlots}
              maxSlots={selectedSlot.maxSlots}
            />
          )}
        </div>
      </section>

      {/* Alternatives banner if current slot is full */}
      {isSelectedSlotFull && detail.alternatives.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
          <div className="flex items-start gap-2.5 text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h2 className="text-sm font-bold sm:text-base">
                Ca bạn chọn tại tiệm này đã kín slot!
              </h2>
              <p className="mt-0.5 text-xs text-amber-800">
                Đừng lo — dưới đây là các tiệm lân cận còn trống slot để bạn đặt
                ngay:
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {detail.alternatives.slice(0, 3).map((alt) => (
              <ShopCard
                key={alt.id}
                shop={alt}
                date={selectedSlot?.date}
                shift={selectedSlot?.shift}
              />
            ))}
          </div>
        </section>
      )}

      {/* Checkout form + summary */}
      <form
        onSubmit={handleCheckout}
        className="grid grid-cols-1 gap-5 lg:grid-cols-3"
      >
        <div className="space-y-4 lg:col-span-2">
          {/* Shift selector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">1. Chọn ca nhận đơn</h2>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {detail.slots.map((slot) => {
                const active = slot.id === selectedSlotId;
                const full = slot.availableSlots <= 0;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-100'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">
                      {SHIFT_LABELS[slot.shift]}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{slot.date}</p>
                    <p
                      className={`mt-1 text-xs font-semibold ${
                        full ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {full
                        ? 'Hết slot'
                        : `Còn ${slot.availableSlots}/${slot.maxSlots} slot`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Service selector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">2. Chọn dịch vụ giặt</h2>
            <div className="mt-3 space-y-2">
              {detail.services.map((service) => {
                const active = service.id === selectedServiceId;
                return (
                  <label
                    key={service.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                      active
                        ? 'border-sky-500 bg-sky-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="service"
                        checked={active}
                        onChange={() => setSelectedServiceId(service.id)}
                      />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {service.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Tối thiểu {service.minQuantity}{' '}
                          {service.unit === 'KG' ? 'kg' : 'món'}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-sky-700">
                      {formatVnd(service.price)}/
                      {service.unit === 'KG' ? 'kg' : 'món'}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Weight & pickup */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              3. Khối lượng ước tính & thông tin lấy đồ
            </h2>
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Số kg ước lượng
                </span>
                <span className="font-bold text-sky-700">
                  {estimatedWeightKg} kg
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={15}
                step={0.5}
                value={estimatedWeightKg}
                onChange={(e) => setEstimatedWeightKg(Number(e.target.value))}
                className="mt-2 w-full accent-sky-500"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Tổng tiền thực tế sẽ được cập nhật lại khi shipper cân đồ tận
                nơi.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Địa chỉ lấy & trả đồ
              </label>
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ghi chú cho shipper / tiệm (tùy chọn)
              </label>
              <input
                type="text"
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value)}
                placeholder="Vd: Phòng 204, gọi trước 5 phút, tách áo trắng..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-sky-400 focus:bg-white"
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-700">
                Phương thức thanh toán
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['COD', 'MOCK_QR'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      paymentMethod === method
                        ? 'border-sky-500 bg-sky-50 text-sky-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {method === 'COD'
                      ? 'Tiền mặt (COD)'
                      : 'QR giả lập (sau cân)'}
                  </button>
                ))}
              </div>
              {paymentMethod === 'MOCK_QR' && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Mã QR thanh toán sẽ hiển thị trên trang theo dõi đơn sau khi
                  đã chốt cân nặng thực tế.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Summary card */}
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-20">
          <h2 className="text-sm font-bold text-slate-900">Tạm tính đơn hàng</h2>
          <div className="mt-3 space-y-2 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>
                Tiền giặt ({billableQty} ×{' '}
                {formatVnd(selectedService?.price ?? 0)})
              </span>
              <span className="font-semibold text-slate-900">
                {formatVnd(estimatedLaundryCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Phí ship 2 chiều (ước tính)</span>
              <span className="font-semibold text-slate-900">
                {formatVnd(estimatedShipping)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-slate-900">
              <span>Tổng tạm tính</span>
              <span className="text-sky-600">{formatVnd(estimatedTotal)}</span>
            </div>
          </div>

          {submitError && (
            <p className="mt-3 rounded-lg bg-rose-50 px-2.5 py-2 text-xs text-rose-700">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || isSelectedSlotFull || !selectedService}
            className="mt-4 w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSelectedSlotFull
              ? 'Ca này đã hết slot'
              : submitting
                ? 'Đang tạo đơn...'
                : 'Xác nhận đặt giặt & book ship'}
          </button>
        </aside>
      </form>
    </div>
  );
}
