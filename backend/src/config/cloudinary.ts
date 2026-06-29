import crypto from 'crypto';
import { VARIANT_UPLOAD_SIGNATURE_TTL_SECONDS } from '../constants/product.constants.js';
import { env } from './env.js';
import { ExternalServiceError, ServiceUnavailableError } from '../utils/errors.js';

const AVATAR_FOLDER = 'users/avatars';
const AVATAR_TRANSFORMATION = 'c_limit,w_1200,q_auto,f_auto';
const VARIANT_TRANSFORMATION = 'c_limit,w_1800,q_auto,f_auto';

interface CloudinaryRuntimeConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

interface UploadSignaturePayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  transformation: string;
  signature: string;
  expiresAt: number;
}

function getCloudinaryRuntimeConfig(): CloudinaryRuntimeConfig {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim() ?? '';
  const apiKey = env.CLOUDINARY_API_KEY?.trim() ?? '';
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim() ?? '';

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ServiceUnavailableError('Cloudinary configuration is missing');
  }

  return { cloudName, apiKey, apiSecret };
}

function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const serialized = Object.entries(params)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${serialized}${apiSecret}`)
    .digest('hex');
}

export function createAvatarUploadSignature(): UploadSignaturePayload {
  return createSignedUploadPayload({
    folder: AVATAR_FOLDER,
    transformation: AVATAR_TRANSFORMATION,
    expiresInSeconds: 60,
  });
}

interface CreateSignedUploadPayloadInput {
  folder: string;
  transformation: string;
  expiresInSeconds: number;
}

function createSignedUploadPayload(
  input: CreateSignedUploadPayloadInput
): UploadSignaturePayload {
  const { cloudName, apiKey, apiSecret } = getCloudinaryRuntimeConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    {
      folder: input.folder,
      timestamp,
      transformation: input.transformation,
    },
    apiSecret
  );

  return {
    cloudName,
    apiKey,
    timestamp,
    folder: input.folder,
    transformation: input.transformation,
    signature,
    expiresAt: timestamp + input.expiresInSeconds,
  };
}

export function createVariantUploadSignature(
  productId: string,
  variantId: string
): UploadSignaturePayload {
  const folder = `products/${productId}/variants/${variantId}`;
  return createSignedUploadPayload({
    folder,
    transformation: VARIANT_TRANSFORMATION,
    expiresInSeconds: VARIANT_UPLOAD_SIGNATURE_TTL_SECONDS,
  });
}

export function getCloudinaryCloudName(): string {
  return getCloudinaryRuntimeConfig().cloudName;
}

const DESTROY_MAX_ATTEMPTS = 3;
const DESTROY_RETRY_DELAYS_MS = [300, 700, 1500];

export async function destroyCloudinaryImage(publicId: string): Promise<void> {
  const { cloudName, apiKey, apiSecret } = getCloudinaryRuntimeConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  // invalidate MUST be included in signature params.
  // Every param sent to Cloudinary (except api_key) must be signed.
  // Omitting invalidate from the signature causes request rejection (502).
  const signature = signCloudinaryParams(
    { invalidate: 'true', public_id: publicId, timestamp },
    apiSecret
  );

  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: apiKey,
    signature,
    invalidate: 'true',
  });

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= DESTROY_MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        }
      );

      // Retry on transient 5xx gateway errors
      if (response.status === 502 || response.status === 503 || response.status === 504) {
        const delay = DESTROY_RETRY_DELAYS_MS[attempt - 1] ?? 1500;
        lastError = new Error(`Cloudinary returned ${response.status} (attempt ${attempt})`);
        if (attempt < DESTROY_MAX_ATTEMPTS) {
          await new Promise<void>((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new ExternalServiceError(
          'Cloudinary',
          `Image destroy failed with status ${response.status} after ${DESTROY_MAX_ATTEMPTS} attempts`
        );
      }

      if (!response.ok) {
        throw new ExternalServiceError(
          'Cloudinary',
          `Image destroy failed with status ${response.status}`
        );
      }

      const payload = (await response.json()) as { result?: string };
      if (payload.result !== 'ok' && payload.result !== 'not found') {
        throw new ExternalServiceError('Cloudinary', 'Unexpected image destroy response');
      }

      // Success
      return;
    } catch (err) {
      if (err instanceof ExternalServiceError) throw err;
      // Network error - retry if attempts remain
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < DESTROY_MAX_ATTEMPTS) {
        const delay = DESTROY_RETRY_DELAYS_MS[attempt - 1] ?? 1500;
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw new ExternalServiceError(
    'Cloudinary',
    `Image destroy failed after ${DESTROY_MAX_ATTEMPTS} attempts: ${lastError?.message ?? 'unknown error'}`
  );
}
