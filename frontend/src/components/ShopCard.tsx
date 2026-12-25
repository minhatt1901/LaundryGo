'use client';

import Link from 'next/link';
import { ArrowRight, Clock, MapPin, Star } from 'lucide-react';
import type { DiscoverShopItem } from '@/types/api';
import { SlotBadge } from './SlotBadge';

export interface ShopCardProps {
  shop: DiscoverShopItem;
  date?: string;
  shift?: string;
}

function formatVnd(amount: number) {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export function ShopCard({ shop, date, shift }: ShopCardProps) {
  const isFull = shop.availableSlots <= 0;
  const query = new URLSearchParams();
  if (date) query.set('date', date);
  if (shift) query.set('shift', shift);
  const href = `/shops/${shop.id}${query.toString() ? `?${query.toString()}` : ''}`;

  return (
    <article
      className={`group rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md ${
        isFull ? 'border-rose-100 bg-slate-50/70' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-bold text-slate-900 group-hover:text-sky-600">
            {shop.name}
          </h3>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{shop.address}</span>
          </p>
        </div>
        <SlotBadge
          availableSlots={shop.availableSlots}
          maxSlots={shop.maxSlots}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1 font-medium text-sky-700">
          {shop.distanceKm.toFixed(1)} km
        </span>
        <span className="inline-flex items-center gap-1">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          {shop.ratingAvg.toFixed(1)} ({shop.ratingCount})
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          Trả sau ~{shop.turnaroundHours}h
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div>
          <span className="text-sm font-bold text-slate-900">
            {formatVnd(shop.minPrice)}/kg
          </span>
          <span className="ml-2 text-xs text-slate-500">
            Ship {formatVnd(shop.shippingFee)}
          </span>
        </div>

        <Link
          href={href}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            isFull
              ? 'border border-rose-200 bg-white text-rose-600 hover:bg-rose-50'
              : 'bg-sky-500 text-white hover:bg-sky-600'
          }`}
        >
          {isFull ? 'Xem tiệm thay thế' : 'Đặt & Ship'}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
