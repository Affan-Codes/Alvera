import { afterEach, describe, expect, it, vi } from 'vitest';
import { OAuthStateModel } from '../src/models/oauthState.model.js';
import { consumeOAuthState } from '../src/services/auth.service.js';

function mockLeanQuery<T>(value: T) {
  return {
    select: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue(value),
    }),
  } as never;
}

describe('consumeOAuthState', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the code verifier and safe redirect path for a valid state', async () => {
    vi.spyOn(OAuthStateModel, 'findOneAndUpdate').mockReturnValue(
      mockLeanQuery({
        codeVerifier: 'verifier-123',
        redirectPath: '/orders?tab=open',
      })
    );

    const result = await consumeOAuthState('state-123');

    expect(result).toEqual({
      codeVerifier: 'verifier-123',
      redirectPath: '/orders?tab=open',
    });
  });

  it('reports already-used state replays distinctly', async () => {
    vi.spyOn(OAuthStateModel, 'findOneAndUpdate').mockReturnValue(
      mockLeanQuery(null)
    );
    vi.spyOn(OAuthStateModel, 'findOne').mockReturnValue(
      mockLeanQuery({
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      })
    );

    await expect(consumeOAuthState('state-123')).rejects.toMatchObject({
      code: 'OAUTH_STATE_ALREADY_USED',
    });
  });

  it('reports expired states distinctly', async () => {
    vi.spyOn(OAuthStateModel, 'findOneAndUpdate').mockReturnValue(
      mockLeanQuery(null)
    );
    vi.spyOn(OAuthStateModel, 'findOne').mockReturnValue(
      mockLeanQuery({
        usedAt: null,
        expiresAt: new Date(Date.now() - 60_000),
      })
    );

    await expect(consumeOAuthState('state-123')).rejects.toMatchObject({
      code: 'OAUTH_STATE_EXPIRED',
    });
  });
});
