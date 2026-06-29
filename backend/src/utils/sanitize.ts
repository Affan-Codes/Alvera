const REDACT_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'authorization',
  'otp',
  'otpHash',
  'secret',
  'signature',
  'code',
  'codeVerifier',
]);

type JsonPrimitive = string | number | boolean | null;
interface JsonObject {
  [key: string]: JsonValue;
}
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

function sanitizeValue(value: unknown): JsonValue {
  if (value === null) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (typeof value === 'object') {
    const output: JsonObject = {};
    const entries = Object.entries(value as Record<string, unknown>);
    for (const [key, current] of entries) {
      if (REDACT_KEYS.has(key)) {
        output[key] = '***REDACTED***';
      } else {
        output[key] = sanitizeValue(current);
      }
    }
    return output;
  }

  return '***UNSERIALIZABLE***';
}

export function sanitizeForLogs(input: unknown): JsonValue {
  return sanitizeValue(input);
}
