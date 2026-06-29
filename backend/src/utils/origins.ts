function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

export function normalizeOrigin(value: string): string {
  return stripTrailingSlash(value.trim());
}

export function getAllowedOrigins(
  primaryOrigin: string,
  extraOrigins: readonly string[] = []
): string[] {
  return [...new Set([primaryOrigin, ...extraOrigins].map(normalizeOrigin))];
}

export function isAllowedOrigin(
  origin: string,
  allowedOrigins: readonly string[]
): boolean {
  return allowedOrigins.includes(normalizeOrigin(origin));
}

export function extractOriginFromHeaders(
  originHeader?: string | null,
  refererHeader?: string | null
): string | null {
  if (originHeader?.trim()) {
    return normalizeOrigin(originHeader);
  }

  if (!refererHeader?.trim()) {
    return null;
  }

  try {
    return normalizeOrigin(new URL(refererHeader).origin);
  } catch {
    return null;
  }
}
