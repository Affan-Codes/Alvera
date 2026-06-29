import type { Request, Response as ExpressResponse } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ValidationError } from '../utils/errors.js';

const INDIA_PINCODE_REGEX = /^\d{6}$/;
const POSTAL_PINCODE_API = 'https://api.postalpincode.in/pincode/';
const NOMINATIM_REVERSE_API = 'https://nominatim.openstreetmap.org/reverse';
const FETCH_TIMEOUT_MS = 7000;
const APP_USER_AGENT = 'AayshaCollections/1.0 (contact@aayshacollections.com)';

// In-memory cache for pincode lookups.
// Pincode data is essentially static (post offices don't change often).
// TTL: 24 hours. Max entries: 1000 (covers most Indian pincodes in use).
interface CachedPincodeResult {
  data: PincodeLocationResult;
  expiresAt: number;
}

const pincodeCache = new Map<string, CachedPincodeResult>();
const PINCODE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PINCODE_CACHE_MAX_SIZE = 1000;

function getCachedPincode(pincode: string): PincodeLocationResult | null {
  const entry = pincodeCache.get(pincode);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    pincodeCache.delete(pincode);
    return null;
  }
  return entry.data;
}

function setCachedPincode(pincode: string, data: PincodeLocationResult): void {
  // Evict oldest entry if at capacity
  if (pincodeCache.size >= PINCODE_CACHE_MAX_SIZE) {
    const firstKey = pincodeCache.keys().next().value;
    if (firstKey) pincodeCache.delete(firstKey);
  }
  pincodeCache.set(pincode, { data, expiresAt: Date.now() + PINCODE_CACHE_TTL_MS });
}

/**
 * Maps legacy and variant state names returned by postalpincode.in
 * to the canonical state names used in our INDIA_STATES enum.
 *
 * The postal API uses older official names or alternate spellings.
 * Without normalization, the state Select field shows blank and
 * Zod validation fails on form submit.
 */
const STATE_NAME_MAP: Record<string, string> = {
  // Puducherry
  Pondicherry: 'Puducherry',
  Pudducherry: 'Puducherry',
  // Jammu & Kashmir — & vs and
  'Jammu & Kashmir': 'Jammu and Kashmir',
  'Jammu and Kashmir': 'Jammu and Kashmir',
  // Andaman — & vs and
  'Andaman & Nicobar Islands': 'Andaman and Nicobar Islands',
  'Andaman and Nicobar': 'Andaman and Nicobar Islands',
  // Odisha (formerly Orissa)
  Orissa: 'Odisha',
  // Uttarakhand (formerly Uttaranchal)
  Uttaranchal: 'Uttarakhand',
  'Uttaranchal Pradesh': 'Uttarakhand',
  // Dadra & Nagar Haveli — merged union territory
  'Dadra and Nagar Haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'Daman and Diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'Dadra & Nagar Haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'Daman & Diu': 'Dadra and Nagar Haveli and Daman and Diu',
  // Telangana — some old pincodes still tagged under Andhra Pradesh
  // (leave as-is, user can correct)
};

function normalizeStateName(raw: string): string {
  return STATE_NAME_MAP[raw.trim()] ?? raw.trim();
}

interface PostOffice {
  Name: string;
  District: string;
  State: string;
  Status: string;
  Pincode: string;
}

interface PincodeApiResponse {
  Status: string;
  PostOffice: PostOffice[] | null;
}

export interface PincodeLocationResult {
  state: string;
  district: string;
  postOffices: string[];
}

export interface GeolocationResult {
  pincode: string | null;
  state: string | null;
  district: string | null;
  city: string | null;
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

export const lookupPincodeController = asyncHandler(async (req: Request, res: ExpressResponse) => {
  const pincode = String(req.params.pincode ?? '').trim();
  if (!INDIA_PINCODE_REGEX.test(pincode)) {
    throw new ValidationError('Pincode must be exactly 6 digits');
  }

  // Check cache first
  const cached = getCachedPincode(pincode);
  if (cached) {
    ApiResponse.success(res, cached);
    return;
  }

  let data: PincodeApiResponse[];
  try {
    const response = await fetchWithTimeout(
      `${POSTAL_PINCODE_API}${pincode}`,
      { headers: { Accept: 'application/json', 'User-Agent': APP_USER_AGENT } },
      FETCH_TIMEOUT_MS
    );
    if (!response.ok) throw new ValidationError('Pincode lookup failed');
    data = (await response.json()) as PincodeApiResponse[];
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw new ValidationError('Pincode lookup timed out');
    if (err instanceof ValidationError) throw err;
    throw new ValidationError('Pincode service unavailable');
  }

  const result = data[0];
  if (!result || result.Status !== 'Success' || !result.PostOffice?.length) {
    throw new ValidationError('Pincode not found');
  }

  const deliveryOffices = result.PostOffice.filter((o) => o.Status === 'Delivery');
  const offices = deliveryOffices.length ? deliveryOffices : result.PostOffice;
  const primary = offices[0]!;
  const postOfficeNames = [...new Set(offices.map((o) => o.Name).filter(Boolean))].slice(0, 8);

  const payload: PincodeLocationResult = {
    // Normalize state name to match our INDIA_STATES enum.
    // The postalpincode.in API uses legacy names (e.g. "Pondicherry", "Jammu & Kashmir")
    // that don't match the current official names in our enum.
    state: normalizeStateName(primary.State),
    district: primary.District,
    postOffices: postOfficeNames,
  };

  setCachedPincode(pincode, payload);
  ApiResponse.success(res, payload);
});

export const reverseGeocodeController = asyncHandler(async (req: Request, res: ExpressResponse) => {
  const lat = parseFloat(String(req.query.lat ?? ''));
  const lon = parseFloat(String(req.query.lon ?? ''));

  if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    throw new ValidationError('Invalid coordinates');
  }

  // Restrict to India bounding box
  if (lat < 6.0 || lat > 37.1 || lon < 68.1 || lon > 97.4) {
    throw new ValidationError('Location is outside India');
  }

  interface NominatimAddress {
    state?: string;
    county?: string;
    state_district?: string;
    city?: string;
    city_district?: string;
    town?: string;
    village?: string;
    suburb?: string;
    neighbourhood?: string;
    postcode?: string;
  }

  interface NominatimResponse {
    address?: NominatimAddress;
    error?: string;
  }

  let nominatimData: NominatimResponse;
  try {
    const url = `${NOMINATIM_REVERSE_API}?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=en`;
    const response = await fetchWithTimeout(
      url,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': APP_USER_AGENT,
        },
      },
      FETCH_TIMEOUT_MS
    );
    if (!response.ok) throw new ValidationError('Reverse geocode failed');
    nominatimData = (await response.json()) as NominatimResponse;
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw new ValidationError('Geocode lookup timed out');
    if (err instanceof ValidationError) throw err;
    throw new ValidationError('Geocode service unavailable');
  }

  if (nominatimData.error || !nominatimData.address) {
    throw new ValidationError('Location not found');
  }

  const addr = nominatimData.address;

  // India city resolution priority:
  // city = actual named city (Mumbai, Pune, Bangalore)
  // city_district = district within a city (useful for large metros like Bengaluru)
  // town = smaller towns
  // village = rural
  // suburb = neighbourhood (LAST resort - "Andheri West" is not a city)
  const city =
    addr.city ??
    addr.city_district ??
    addr.town ??
    addr.village ??
    addr.suburb ??
    null;

  // India: state_district is more reliable than county
  const district =
    addr.state_district ??
    addr.county ??
    null;

  // Strip Unicode diacritics: "Maharashtra" example
  // Ensures the returned state name matches the INDIA_STATES enum
  const rawState = addr.state ?? null;
  const state = rawState
    // First strip diacritics (handles "Mahārāshtra" -> "Maharashtra")
    ? normalizeStateName(
        rawState.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
      )
    : null;

  const payload: GeolocationResult = {
    pincode: addr.postcode ?? null,
    state,
    district,
    city,
  };

  ApiResponse.success(res, payload);
});
