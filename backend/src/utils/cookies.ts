import type { Request } from 'express';

export function getCookieValue(req: Request, cookieName: string): string | null {
  // Primary: use cookie-parser populated req.cookies
  if (req.cookies && typeof req.cookies[cookieName] === 'string') {
    return req.cookies[cookieName] as string;
  }

  // Fallback: manual parse (for compatibility if cookie-parser is not applied)
  const cookieHeader = req.header('Cookie');
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    if (key !== cookieName) continue;
    const rawValue = trimmed.slice(eqIndex + 1);
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }

  return null;
}
