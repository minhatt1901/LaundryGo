'use client';

import { MapPin } from 'lucide-react';

export interface PresetLocation {
  id: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
}

export const BOARDING_PRESETS: PresetLocation[] = [
  {
    id: 'ltk',
    label: 'KTX Lý Thường Kiệt (Q.10)',
    address: '123 Lý Thường Kiệt, Quận 10, TP.HCM',
    lat: 10.772,
    lng: 106.658,
  },
  {
    id: 'tb',
    label: 'Khu trọ Tân Bình',
    address: '88 Hoàng Hoa Thám, Tân Bình, TP.HCM',
    lat: 10.799,
    lng: 106.647,
  },
  {
    id: 'q3',
    label: 'Cụm trọ Quận 3',
    address: '215 Cách Mạng Tháng 8, Quận 3, TP.HCM',
    lat: 10.776,
    lng: 106.681,
  },
];

export interface LocationPickerProps {
  value: PresetLocation;
  onChange: (location: PresetLocation) => void;
}

export function LocationPicker({ value, onChange }: LocationPickerProps) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
      <MapPin className="h-4 w-4 shrink-0 text-sky-500" />
      <label htmlFor="location-preset" className="sr-only">
        Chọn nhà trọ
      </label>
      <select
        id="location-preset"
        value={value.id}
        onChange={(e) => {
          const found = BOARDING_PRESETS.find((p) => p.id === e.target.value);
          if (found) onChange(found);
        }}
        className="w-full bg-transparent text-xs font-medium text-slate-700 outline-none sm:text-sm"
      >
        {BOARDING_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.label}
          </option>
        ))}
      </select>
    </div>
  );
}
