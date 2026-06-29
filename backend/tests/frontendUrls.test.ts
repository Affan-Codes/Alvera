import { describe, expect, it } from 'vitest';
import { sanitizeInternalRedirectPath } from '../src/utils/frontendUrls.js';

describe('frontend URL helpers', () => {
  it('accepts safe internal redirect paths', () => {
    expect(sanitizeInternalRedirectPath('/orders?tab=open#latest')).toBe(
      '/orders?tab=open#latest'
    );
  });

  it('rejects empty or external redirect paths', () => {
    expect(sanitizeInternalRedirectPath('')).toBeNull();
    expect(sanitizeInternalRedirectPath('https://evil.example.com')).toBeNull();
    expect(sanitizeInternalRedirectPath('//evil.example.com')).toBeNull();
  });
});
