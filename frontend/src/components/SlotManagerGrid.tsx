'use client';

import { Minus, Plus } from 'lucide-react';
import type { Shift, TimeSlotDto } from '@/types/api';
import { SlotBadge } from './SlotBadge';

const SHIFT_LABELS: Record<Shift, string> = {
  MORNING: 'Sáng (08:00–12:00)',
  AFTERNOON: 'Chiều (13:00–17:00)',
  EVENING: 'Tối (18:00–21:00)',
};

export interface SlotManagerGridProps {
  slots: TimeSlotDto[];
  updatingSlotId: string | null;
  onUpdateMaxSlots: (slot: TimeSlotDto, nextMaxSlots: number) => Promise<void>;
}

export function SlotManagerGrid({
  slots,
  updatingSlotId,
  onUpdateMaxSlots,
}: SlotManagerGridProps) {
  if (slots.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
        Chưa có cấu hình ca giặt nào cho hôm nay / ngày mai.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {slots.map((slot) => {
        const isUpdating = updatingSlotId === slot.id;
        const canDecrement = slot.maxSlots > slot.bookedSlots;
        return (
          <div
            key={slot.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {SHIFT_LABELS[slot.shift]}
                </p>
                <p className="text-xs text-slate-500">{slot.date}</p>
              </div>
              <SlotBadge
                availableSlots={slot.availableSlots}
                maxSlots={slot.maxSlots}
              />
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
              <div className="text-xs text-slate-600">
                Đã đặt:{' '}
                <span className="font-bold text-slate-900">
                  {slot.bookedSlots}
                </span>
                {' / '}
                Tối đa:{' '}
                <span className="font-bold text-sky-700">{slot.maxSlots}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Giảm slot ${slot.shift} ${slot.date}`}
                  disabled={!canDecrement || isUpdating}
                  onClick={() => onUpdateMaxSlots(slot, slot.maxSlots - 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Tăng slot ${slot.shift} ${slot.date}`}
                  disabled={isUpdating}
                  onClick={() => onUpdateMaxSlots(slot, slot.maxSlots + 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
