import { describe, expect, it } from 'vitest';
import {
  extractOriginFromHeaders,
  getAllowedOrigins,
  isAllowedOrigin,
} from '../src/utils/origins.js';

describe('origin utilities', () => {
  it('deduplicates and normalizes allowed origins', () => {
    expect(
      getAllowedOrigins('https://app.example.com/', [
        'https://admin.example.com',
        'https://app.example.com',
      ])
    ).toEqual(['https://app.example.com', 'https://admin.example.com']);
  });

  it('matches allowed origins after normalization', () => {
    const allowedOrigins = getAllowedOrigins('https://app.example.com', [
      'https://admin.example.com',
    ]);

    expect(isAllowedOrigin('https://admin.example.com/', allowedOrigins)).toBe(
      true
    );
    expect(isAllowedOrigin('https://evil.example.com', allowedOrigins)).toBe(
      false
    );
  });

  it('extracts origin from origin or referer headers', () => {
    expect(
      extractOriginFromHeaders('https://app.example.com/', null)
    ).toBe('https://app.example.com');
    expect(
      extractOriginFromHeaders(
        undefined,
        'https://admin.example.com/orders?tab=open'
      )
    ).toBe('https://admin.example.com');
    expect(extractOriginFromHeaders(undefined, 'not-a-url')).toBeNull();
  });
});
