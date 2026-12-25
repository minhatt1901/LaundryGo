import { describe, it, expect } from 'vitest';
import {
  calculateHaversineKm,
  calculateShippingFee,
  getDefaultShift,
} from '../src/utils/geo';

describe('Geo & shipping fee utils', () => {
  it('computes tiered shipping fee accurately', () => {
    expect(calculateShippingFee(0.8)).toBe(10000);
    expect(calculateShippingFee(1.0)).toBe(10000);
    expect(calculateShippingFee(2.5)).toBe(15000);
    expect(calculateShippingFee(3.0)).toBe(15000);
    expect(calculateShippingFee(3.4)).toBe(20000);
  });

  it('computes zero Haversine distance for identical points', () => {
    expect(calculateHaversineKm(10.772, 106.658, 10.772, 106.658)).toBe(0);
    expect(calculateHaversineKm(10.772, 106.658, 10.781, 106.658)).toBeGreaterThan(
      0.9
    );
  });

  it('maps UTC+7 hours to default shifts accurately', () => {
    expect(getDefaultShift(new Date('2026-12-10T02:00:00Z'))).toBe('MORNING'); // 09:00 UTC+7
    expect(getDefaultShift(new Date('2026-12-10T07:00:00Z'))).toBe('AFTERNOON'); // 14:00 UTC+7
    expect(getDefaultShift(new Date('2026-12-10T13:00:00Z'))).toBe('EVENING'); // 20:00 UTC+7
  });
});
