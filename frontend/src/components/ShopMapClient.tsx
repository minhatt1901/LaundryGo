'use client';

import 'leaflet/dist/leaflet.css';
import Link from 'next/link';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import type { DiscoverShopItem } from '@/types/api';

export interface ShopMapClientProps {
  shops: DiscoverShopItem[];
  userLocation: { lat: number; lng: number; label: string };
  date?: string;
  shift?: string;
}

function getMarkerColor(availableSlots: number) {
  if (availableSlots <= 0) return '#e11d48';
  if (availableSlots <= 2) return '#d97706';
  return '#059669';
}

export default function ShopMapClient({
  shops,
  userLocation,
  date,
  shift,
}: ShopMapClientProps) {
  return (
    <div
      data-testid="shop-map-container"
      className="h-[460px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <MapContainer
        center={[userLocation.lat, userLocation.lng]}
        zoom={14}
        className="h-full w-full"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <CircleMarker
          center={[userLocation.lat, userLocation.lng]}
          radius={9}
          pathOptions={{
            color: '#0284c7',
            fillColor: '#0ea5e9',
            fillOpacity: 0.9,
            weight: 3,
          }}
        >
          <Popup>
            <div className="text-xs">
              <p className="font-bold text-slate-900">Vị trí của bạn</p>
              <p className="text-slate-600">{userLocation.label}</p>
            </div>
          </Popup>
        </CircleMarker>

        {shops.map((shop) => {
          const color = getMarkerColor(shop.availableSlots);
          const query = new URLSearchParams();
          if (date) query.set('date', date);
          if (shift) query.set('shift', shift);
          const href = `/shops/${shop.id}${query.toString() ? `?${query.toString()}` : ''}`;

          return (
            <CircleMarker
              key={shop.id}
              center={[shop.lat, shop.lng]}
              radius={10}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: 0.8,
                weight: 2,
              }}
            >
              <Popup>
                <div className="min-w-[160px] text-xs">
                  <p className="font-bold text-slate-900">{shop.name}</p>
                  <p className="mt-0.5 text-slate-600">
                    {shop.distanceKm.toFixed(1)} km ·{' '}
                    {shop.availableSlots > 0
                      ? `Còn ${shop.availableSlots}/${shop.maxSlots} slot`
                      : 'Hết slot'}
                  </p>
                  <Link
                    href={href}
                    className="mt-2 inline-block font-semibold text-sky-600 hover:underline"
                  >
                    {shop.availableSlots > 0
                      ? 'Đặt & Ship →'
                      : 'Xem tiệm thay thế →'}
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
