import { env } from './env.js';
import { ExternalServiceError } from '../utils/errors.js';

interface ShiprocketAuthResponse {
  token: string;
}

let authToken: string | null = null;
let authTokenExpiresAt = 0;

async function fetchShiprocketToken(): Promise<string> {
  const response = await fetch(`${env.SHIPROCKET_BASE_URL}/v1/external/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: env.SHIPROCKET_EMAIL,
      password: env.SHIPROCKET_PASSWORD,
    }),
  });

  if (!response.ok) {
    throw new ExternalServiceError('Shiprocket', 'Authentication failed', {
      status: response.status,
    });
  }

  const data = (await response.json()) as ShiprocketAuthResponse;
  authToken = data.token;
  authTokenExpiresAt = Date.now() + 9 * 60 * 1000;
  return data.token;
}

export async function getShiprocketToken(): Promise<string> {
  if (authToken && authTokenExpiresAt > Date.now()) {
    return authToken;
  }
  return fetchShiprocketToken();
}

export async function shiprocketRequest<TPayload>(
  path: string,
  payload: TPayload
): Promise<unknown> {
  const token = await getShiprocketToken();
  const response = await fetch(`${env.SHIPROCKET_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new ExternalServiceError('Shiprocket', 'Request failed', {
      status: response.status,
      path,
    });
  }

  return response.json();
}
