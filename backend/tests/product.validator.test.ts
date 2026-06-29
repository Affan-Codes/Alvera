import { describe, expect, it } from 'vitest';
import { listProductsQuerySchema } from '../src/validators/product.validator.js';

describe('product validators', () => {
  it('accepts a trimmed catalog search query', () => {
    const parsed = listProductsQuerySchema.parse({
      q: '  kurta  ',
      page: 1,
      limit: 24,
    });

    expect(parsed.q).toBe('kurta');
  });

  it('rejects an invalid price range', () => {
    expect(() =>
      listProductsQuerySchema.parse({
        minPrice: 2000,
        maxPrice: 1000,
      })
    ).toThrow();
  });
});
