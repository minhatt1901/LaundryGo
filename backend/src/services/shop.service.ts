import { Shift } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/errorHandler';
import {
  calculateHaversineKm,
  calculateShippingFee,
  getDefaultShift,
  getTodayDateStr,
} from '../utils/geo';

export interface DiscoverShopItem {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  description: string | null;
  isOpen: boolean;
  turnaroundHours: number;
  ratingAvg: number;
  ratingCount: number;
  distanceKm: number;
  minPrice: number;
  shippingFee: number;
  timeSlotId: string | null;
  maxSlots: number;
  bookedSlots: number;
  availableSlots: number;
  estimatedReturnAt: string;
}

function getDateOffsetFrom(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function computeEstimatedReturnAt(turnaroundHours: number): string {
  return new Date(Date.now() + turnaroundHours * 60 * 60 * 1000).toISOString();
}

async function ensureSlotExists(shopId: string, date: string, shift: Shift) {
  return prisma.timeSlot.upsert({
    where: { shopId_date_shift: { shopId, date, shift } },
    update: {},
    create: { shopId, date, shift, maxSlots: 8, bookedSlots: 0 },
  });
}

async function buildDiscoverItems(
  lat: number,
  lng: number,
  date: string,
  shift: Shift,
  excludeShopId?: string
): Promise<DiscoverShopItem[]> {
  const shops = await prisma.laundryShop.findMany({
    where: {
      isOpen: true,
      ...(excludeShopId ? { id: { not: excludeShopId } } : {}),
    },
    include: {
      services: true,
      timeSlots: {
        where: { date, shift },
      },
    },
  });

  const items: DiscoverShopItem[] = [];
  for (const shop of shops) {
    const slot =
      shop.timeSlots[0] ?? (await ensureSlotExists(shop.id, date, shift));
    const distanceKm = calculateHaversineKm(lat, lng, shop.lat, shop.lng);
    const minPrice =
      shop.services.length > 0
        ? Math.min(...shop.services.map((s) => s.price))
        : 0;
    const availableSlots = Math.max(0, slot.maxSlots - slot.bookedSlots);

    items.push({
      id: shop.id,
      name: shop.name,
      address: shop.address,
      lat: shop.lat,
      lng: shop.lng,
      phone: shop.phone,
      description: shop.description,
      isOpen: shop.isOpen,
      turnaroundHours: shop.turnaroundHours,
      ratingAvg: shop.ratingAvg,
      ratingCount: shop.ratingCount,
      distanceKm,
      minPrice,
      shippingFee: calculateShippingFee(distanceKm),
      timeSlotId: slot.id,
      maxSlots: slot.maxSlots,
      bookedSlots: slot.bookedSlots,
      availableSlots,
      estimatedReturnAt: computeEstimatedReturnAt(shop.turnaroundHours),
    });
  }

  return items;
}

export async function discoverShops(input: {
  lat?: number;
  lng?: number;
  date?: string;
  shift?: Shift;
  onlyAvailable?: boolean;
  sortBy?: 'distance' | 'price' | 'earliestReturn';
  q?: string;
}) {
  const lat = input.lat ?? 10.772;
  const lng = input.lng ?? 106.658;
  const date = input.date ?? getTodayDateStr();
  const shift = input.shift ?? getDefaultShift();
  const sortBy = input.sortBy ?? 'distance';

  let items = await buildDiscoverItems(lat, lng, date, shift);

  // Filter by radius: start at 5 km, widen to 10 km if empty
  const within5km = items.filter((i) => i.distanceKm <= 5);
  items = within5km.length > 0 ? within5km : items.filter((i) => i.distanceKm <= 10);

  if (input.q && input.q.trim()) {
    const keyword = input.q.trim().toLowerCase();
    items = items.filter(
      (i) =>
        i.name.toLowerCase().includes(keyword) ||
        i.address.toLowerCase().includes(keyword)
    );
  }

  if (input.onlyAvailable) {
    items = items.filter((i) => i.availableSlots > 0);
  }

  // Always prioritize shops with open slots first
  items.sort((a, b) => {
    const aOpen = a.availableSlots > 0 ? 0 : 1;
    const bOpen = b.availableSlots > 0 ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;

    if (sortBy === 'price') return a.minPrice - b.minPrice;
    if (sortBy === 'earliestReturn')
      return a.turnaroundHours - b.turnaroundHours;
    return a.distanceKm - b.distanceKm;
  });

  const alternatives = items
    .filter((i) => i.availableSlots > 0)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);

  return {
    date,
    shift,
    shops: items,
    alternatives,
  };
}

export async function getShopDetail(
  shopId: string,
  query: {
    lat?: number;
    lng?: number;
    date?: string;
    shift?: Shift;
  }
) {
  const shop = await prisma.laundryShop.findUnique({
    where: { id: shopId },
    include: {
      services: { orderBy: { price: 'asc' } },
      reviews: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { customer: { select: { fullName: true } } },
      },
    },
  });

  if (!shop) {
    throw new AppError(404, 'Không tìm thấy tiệm giặt', 'SHOP_NOT_FOUND');
  }

  const today = getTodayDateStr();
  const tomorrow = getDateOffsetFrom(today, 1);
  const selectedDate = query.date ?? today;
  const selectedShift = query.shift ?? getDefaultShift();
  const shifts: Shift[] = [Shift.MORNING, Shift.AFTERNOON, Shift.EVENING];

  // Ensure today and tomorrow slots exist
  const slots = [];
  for (const d of [today, tomorrow]) {
    for (const s of shifts) {
      const slot = await ensureSlotExists(shop.id, d, s);
      slots.push({
        id: slot.id,
        shopId: slot.shopId,
        date: slot.date,
        shift: slot.shift,
        maxSlots: slot.maxSlots,
        bookedSlots: slot.bookedSlots,
        availableSlots: Math.max(0, slot.maxSlots - slot.bookedSlots),
      });
    }
  }

  const currentSlot = slots.find(
    (s) => s.date === selectedDate && s.shift === selectedShift
  );

  let alternatives: DiscoverShopItem[] = [];
  if (!currentSlot || currentSlot.availableSlots <= 0) {
    const lat = query.lat ?? shop.lat;
    const lng = query.lng ?? shop.lng;
    const others = await buildDiscoverItems(
      lat,
      lng,
      selectedDate,
      selectedShift,
      shop.id
    );
    alternatives = others
      .filter((o) => o.availableSlots > 0)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3);
  }

  return {
    shop: {
      id: shop.id,
      ownerId: shop.ownerId,
      name: shop.name,
      address: shop.address,
      lat: shop.lat,
      lng: shop.lng,
      phone: shop.phone,
      description: shop.description,
      isOpen: shop.isOpen,
      turnaroundHours: shop.turnaroundHours,
      ratingAvg: shop.ratingAvg,
      ratingCount: shop.ratingCount,
    },
    services: shop.services,
    slots,
    reviews: shop.reviews.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      customerId: r.customerId,
      shopId: r.shopId,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      customerName: r.customer.fullName,
    })),
    alternatives,
  };
}
