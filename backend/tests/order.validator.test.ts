import { describe, expect, it } from 'vitest';
import {
  listMyOrdersQuerySchema,
  orderIdParamSchema,
} from '../src/validators/order.validator.js';

describe('order validators', () => {
  it('accepts valid list pagination input', () => {
    const parsed = listMyOrdersQuerySchema.parse({
      page: '2',
      limit: '50',
    });

    expect(parsed).toEqual({
      page: 2,
      limit: 50,
    });
  });

  it('rejects an invalid page', () => {
    expect(() =>
      listMyOrdersQuerySchema.parse({
        page: 0,
        limit: 20,
      })
    ).toThrow();
  });

  it('rejects an invalid limit', () => {
    expect(() =>
      listMyOrdersQuerySchema.parse({
        page: 1,
        limit: 101,
      })
    ).toThrow();
  });

  it('rejects an invalid order identifier param', () => {
    expect(() =>
      orderIdParamSchema.parse({
        orderId: 'not-an-object-id',
      })
    ).toThrow();
  });
});
