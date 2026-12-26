import { describe, it, expect } from 'vitest';
import { calculateLaundryTotal, generateOrderCode } from '../src/services/pricing';

describe('Pricing & Order code helpers', () => {
  it('applies minQuantity floor when weight is below minimum', () => {
    expect(calculateLaundryTotal(1.0, 2.0, 12000, 10000)).toBe(34000);
    expect(calculateLaundryTotal(1.5, 2.0, 15000, 15000)).toBe(45000);
  });

  it('calculates total using actual weight when above minimum', () => {
    expect(calculateLaundryTotal(4.5, 2.0, 12000, 10000)).toBe(64000);
  });

  it('generates LG-prefixed order codes', () => {
    const code = generateOrderCode();
    expect(code).toMatch(/^LG-\d+$/);
  });
});
