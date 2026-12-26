'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  LayoutList,
  Map as MapIcon,
  Search,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type {
  DiscoverResponse,
  DiscoverShopItem,
  Shift,
  SlotUpdatedEvent,
} from '@/types/api';
import {
  BOARDING_PRESETS,
  LocationPicker,
  type PresetLocation,
} from '@/components/LocationPicker';
import { ShopCard } from '@/components/ShopCard';
import { ShopMap } from '@/components/ShopMap';

const SHIFT_LABELS: Record<Shift, string> = {
  MORNING: 'Sáng (08:00–12:00)',
  AFTERNOON: 'Chiều (13:00–17:00)',
  EVENING: 'Tối (18:00–21:00)',
};

export default function HomePage() {
  const [location, setLocation] = useState<PresetLocation>(BOARDING_PRESETS[0]);
  const [shift, setShift] = useState<Shift | ''>('');
  const [search, setSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState<'distance' | 'price' | 'earliestReturn'>(
    'distance'
  );
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const [data, setData] = useState<DiscoverResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadShops = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        lat: String(location.lat),
        lng: String(location.lng),
        sortBy,
        onlyAvailable: String(onlyAvailable),
      });
      if (shift) params.set('shift', shift);
      if (search.trim()) params.set('q', search.trim());

      const res = await apiFetch<DiscoverResponse>(
        `/shops/discover?${params.toString()}`
      );
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách tiệm giặt lúc này'
      );
    } finally {
      setLoading(false);
    }
  }, [location.lat, location.lng, onlyAvailable, search, shift, sortBy]);

  useEffect(() => {
    loadShops();
  }, [loadShops]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.emit('join', { room: 'discover' });

    function handleSlotUpdated(payload: SlotUpdatedEvent) {
      setData((prev) => {
        if (!prev) return prev;
        if (payload.date !== prev.date || payload.shift !== prev.shift) {
          return prev;
        }
        const updatedShops = prev.shops.map((shop) =>
          shop.id === payload.shopId
            ? {
                ...shop,
                availableSlots: payload.availableSlots,
                maxSlots: payload.maxSlots,
              }
            : shop
        );
        return { ...prev, shops: updatedShops };
      });
    }

    socket.on('slot:updated', handleSlotUpdated);
    return () => {
      socket.off('slot:updated', handleSlotUpdated);
    };
  }, []);

  const shops: DiscoverShopItem[] = data?.shops ?? [];
  const openShops = shops.filter((s) => s.availableSlots > 0);
  const hasFullShop = shops.some((s) => s.availableSlots <= 0);
  const activeShift = (shift || data?.shift || 'AFTERNOON') as Shift;

  return (
    <div className="space-y-5">
      {/* Header & Location bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Tìm tiệm giặt còn trống slot quanh bạn
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Ưu tiên hiển thị tiệm đang nhận đơn để bạn không phải chờ giờ cao
              điểm.
            </p>
          </div>
          <div className="w-full md:w-72">
            <LocationPicker value={location} onChange={setLocation} />
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên tiệm, địa chỉ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-400 focus:bg-white"
            />
          </div>

          <select
            value={activeShift}
            onChange={(e) => setShift(e.target.value as Shift)}
            aria-label="Chọn ca giặt"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
          >
            <option value="MORNING">{SHIFT_LABELS.MORNING}</option>
            <option value="AFTERNOON">{SHIFT_LABELS.AFTERNOON}</option>
            <option value="EVENING">{SHIFT_LABELS.EVENING}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as 'distance' | 'price' | 'earliestReturn'
              )
            }
            aria-label="Sắp xếp theo"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
          >
            <option value="distance">Gần nhất</option>
            <option value="price">Giá/kg thấp nhất</option>
            <option value="earliestReturn">Trả sớm nhất</option>
          </select>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOnlyAvailable((v) => !v)}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                onlyAvailable
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {onlyAvailable ? '✓ Còn slot ngay' : 'Còn slot ngay'}
            </button>
          </div>
        </div>
      </section>

      {/* Peak-hour banner */}
      {!loading && !error && hasFullShop && openShops.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
          <p>
            <span className="font-semibold">
              Một số tiệm quanh bạn đã kín slot ca này.
            </span>{' '}
            Hệ thống đã tự động đưa{' '}
            <span className="font-semibold">{openShops.length} tiệm còn chỗ</span>{' '}
            gần nhất lên đầu danh sách.
          </p>
        </div>
      )}

      {/* View mode toggle */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-500 sm:text-sm">
          {loading
            ? 'Đang tìm tiệm quanh bạn...'
            : `Hiển thị ${shops.length} tiệm · Ca ${SHIFT_LABELS[activeShift]}`}
        </p>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'list'
                ? 'bg-sky-500 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <LayoutList className="h-3.5 w-3.5" />
            Danh sách
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'map'
                ? 'bg-sky-500 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Bản đồ
          </button>
        </div>
      </div>

      {/* Content */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={loadShops}
            className="ml-auto rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 shadow-sm hover:bg-rose-100"
          >
            Thử lại
          </button>
        </div>
      )}

      {!error && viewMode === 'map' && (
        <ShopMap
          shops={shops}
          userLocation={{
            lat: location.lat,
            lng: location.lng,
            label: location.label,
          }}
          date={data?.date}
          shift={activeShift}
        />
      )}

      {!error && viewMode === 'list' && (
        <>
          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : shops.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-700">
                Chưa tìm thấy tiệm giặt phù hợp
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Hãy thử tắt bộ lọc &ldquo;Còn slot ngay&rdquo; hoặc chuyển sang
                ca khác.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {shops.map((shop) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  date={data?.date}
                  shift={activeShift}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
