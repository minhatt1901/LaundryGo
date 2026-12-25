'use client';

export interface SlotBadgeProps {
  availableSlots: number;
  maxSlots: number;
}

export function SlotBadge({ availableSlots, maxSlots }: SlotBadgeProps) {
  let colorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  let dotClass = 'bg-emerald-500';
  let label = `Còn ${availableSlots}/${maxSlots} slot`;

  if (availableSlots <= 0) {
    colorClass = 'bg-rose-50 text-rose-700 border-rose-200';
    dotClass = 'bg-rose-500';
    label = `Hết slot (0/${maxSlots})`;
  } else if (availableSlots <= 2) {
    colorClass = 'bg-amber-50 text-amber-700 border-amber-200';
    dotClass = 'bg-amber-500';
    label = `Sắp đầy (${availableSlots}/${maxSlots})`;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {label}
    </span>
  );
}
