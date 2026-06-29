import { describe, expect, it } from 'vitest';
import { hashString, hmacHex } from '../src/utils/crypto.js';

describe('crypto helpers', () => {
  it('hashString is deterministic', () => {
    const first = hashString('payload');
    const second = hashString('payload');
    expect(first).toBe(second);
    expect(first).toHaveLength(64);
  });

  it('hmacHex generates stable signatures', () => {
    const sig = hmacHex('secret', 'a|b');
    expect(sig).toBe(hmacHex('secret', 'a|b'));
  });
});
