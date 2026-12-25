import { Shift } from '@prisma/client';

const EARTH_RADIUS_KM = 6371;
const UTC7_OFFSET_MS = 7 * 60 * 60 * 1000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function calculateShippingFee(distanceKm: number): number {
  if (distanceKm <= 1) return 10000;
  if (distanceKm <= 3) return 15000;
  return 20000;
}

export function getDefaultShift(now: Date = new Date()): Shift {
  const utc7 = new Date(now.getTime() + UTC7_OFFSET_MS);
  const hour = utc7.getUTCHours();
  if (hour < 12) return Shift.MORNING;
  if (hour <= 17) return Shift.AFTERNOON;
  return Shift.EVENING;
}

export function getTodayDateStr(now: Date = new Date()): string {
  const utc7 = new Date(now.getTime() + UTC7_OFFSET_MS);
  return utc7.toISOString().slice(0, 10);
}
