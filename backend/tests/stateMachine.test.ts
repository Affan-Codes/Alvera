import { describe, expect, it } from 'vitest';
import {
  ORDER_ALLOWED_TRANSITIONS,
  ORDER_STATUS,
} from '../src/constants/order.constants.js';
import { assertTransition } from '../src/utils/stateMachine.js';

describe('order state machine', () => {
  it('allows legal transition', () => {
    expect(() =>
      assertTransition(
        ORDER_STATUS.PENDING_PAYMENT,
        ORDER_STATUS.CONFIRMED,
        ORDER_ALLOWED_TRANSITIONS,
        'order'
      )
    ).not.toThrow();
  });

  it('rejects illegal transition', () => {
    expect(() =>
      assertTransition(
        ORDER_STATUS.PENDING_PAYMENT,
        ORDER_STATUS.DELIVERED,
        ORDER_ALLOWED_TRANSITIONS,
        'order'
      )
    ).toThrowError(/Illegal order state transition/);
  });
});
