'use client';

import { Check, XCircle } from 'lucide-react';
import type { OrderStatus } from '@/types/api';

const STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: 'PENDING_PICKUP', label: 'Chờ lấy đồ' },
  { status: 'PICKUP_ASSIGNED', label: 'Shipper đang đến' },
  { status: 'PICKED_UP', label: 'Đã lấy & cân đồ' },
  { status: 'WASHING', label: 'Đang giặt' },
  { status: 'READY_FOR_RETURN', label: 'Giặt xong' },
  { status: 'DELIVERING_RETURN', label: 'Đang giao trả' },
  { status: 'COMPLETED', label: 'Hoàn tất' },
];

export interface OrderStepperProps {
  status: OrderStatus;
}

export function OrderStepper({ status }: OrderStepperProps) {
  if (status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
        <XCircle className="h-5 w-5 shrink-0" />
        Đơn hàng đã được hủy và hoàn lại slot cho tiệm.
      </div>
    );
  }

  const currentIdx = STEPS.findIndex((s) => s.status === status);

  return (
    <div className="overflow-x-auto pb-2">
      <ol className="flex min-w-[640px] items-center justify-between gap-2">
        {STEPS.map((step, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          return (
            <li key={step.status} className="relative flex flex-1 flex-col items-center">
              {idx > 0 && (
                <div
                  className={`absolute left-[-50%] top-4 h-0.5 w-full ${
                    idx <= currentIdx ? 'bg-sky-500' : 'bg-slate-200'
                  }`}
                />
              )}
              <div
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                  done
                    ? 'border-sky-500 bg-sky-500 text-white'
                    : active
                      ? 'border-sky-500 bg-sky-50 text-sky-700 ring-4 ring-sky-100'
                      : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : idx + 1}
              </div>
              <span
                className={`mt-2 text-center text-[11px] font-medium leading-tight ${
                  active
                    ? 'font-bold text-sky-700'
                    : done
                      ? 'text-slate-700'
                      : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
