import { describe, expect, it } from 'vitest';
import { computeShippingPaise, computeTaxPaise } from '../src/utils/money.js';

describe('money calculation', () => {
  it('computes tax server-side', () => {
    expect(computeTaxPaise(1000, 0.18)).toBe(180);
  });

  it('applies free shipping threshold', () => {
    expect(computeShippingPaise(800, 500, 100)).toBe(0);
    expect(computeShippingPaise(499, 500, 100)).toBe(100);
  });
});
