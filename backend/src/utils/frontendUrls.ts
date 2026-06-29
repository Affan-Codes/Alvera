import { env } from '../config/env.js';

function normalizeBaseUrl(): string {
  return env.FRONTEND_URL.replace(/\/$/, '');
}

export function sanitizeInternalRedirectPath(
  value: string | null | undefined
): string | null {
  if (!value) return null;

  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }

  return trimmed;
}

export function buildFrontendUrl(
  pathname: string,
  query: Record<string, string | null | undefined> = {}
): string {
  const url = new URL(pathname, normalizeBaseUrl());

  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string' && value.length > 0) {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}

export function buildFrontendOAuthCallbackUrl(
  redirectPath?: string | null
): string {
  return buildFrontendUrl('/auth/google/callback', {
    next: sanitizeInternalRedirectPath(redirectPath),
  });
}
