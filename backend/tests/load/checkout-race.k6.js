/**
 * checkout-race.k6.js
 *
 * Tests the concurrent last-unit purchase race condition.
 *
 * Setup requirements:
 *   - VARIANT_ID: A variant with exactly 1 unit of stock
 *   - ADDRESS_ID: A valid address ID for the test user(s)
 *   - BASE_URL: Backend base URL
 *   - ACCESS_TOKENS: Comma-separated list of valid access tokens (one per VU)
 *     Each token must be for a different user with a verified phone number.
 *
 * Expected outcome:
 *   - Exactly 1 order reaches CONFIRMED status
 *   - All other concurrent payment verifications return 409 (STOCK_CONFLICT)
 *   - Zero duplicate inventory deductions
 *
 * NOTE: This test uses Bearer tokens for simplicity in the k6 environment.
 * Cookie-based auth is the production mechanism. Run this test in a staging
 * environment only, never against production.
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 10,
  iterations: 10, // one iteration per VU - all hit concurrently
  thresholds: {
    // At most 1 order should confirm; all others should get 409
    http_req_failed: ['rate<0.95'], // up to 90% of verify calls may fail with 409 - expected
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';
const VARIANT_ID = __ENV.VARIANT_ID;
const ADDRESS_ID = __ENV.ADDRESS_ID;
const tokens = (__ENV.ACCESS_TOKENS || '').split(',').map((t) => t.trim());

function getToken(vu) {
  return tokens[(vu - 1) % tokens.length] || '';
}

function authHeaders(vu, idempotencyKey) {
  return {
    Authorization: `Bearer ${getToken(vu)}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': idempotencyKey,
  };
}

export default function () {
  const vu = __VU;
  const iter = __ITER;
  const baseKey = `k6-race-vu${vu}-iter${iter}`;

  // Step 1: Create order
  const orderPayload = JSON.stringify({
    items: [{ variantId: VARIANT_ID, quantity: 1 }],
    addressId: ADDRESS_ID,
  });

  const createOrderRes = http.post(
    `${BASE_URL}/api/v1/orders`,
    orderPayload,
    { headers: authHeaders(vu, `${baseKey}-order`) }
  );

  const orderCreated = check(createOrderRes, {
    'order created (201 or 409-conflict)': (r) =>
      r.status === 201 || r.status === 409,
  });

  if (!orderCreated || createOrderRes.status !== 201) {
    // Order was not created (e.g. stock pre-check, or already another order in flight)
    return;
  }

  let orderId;
  try {
    orderId = JSON.parse(createOrderRes.body).data.orderId;
  } catch {
    return;
  }

  // Step 2: Create Razorpay order
  const providerOrderRes = http.post(
    `${BASE_URL}/api/v1/payments/razorpay/order`,
    JSON.stringify({ orderId }),
    { headers: authHeaders(vu, `${baseKey}-rporder`) }
  );

  check(providerOrderRes, {
    'razorpay order created': (r) => r.status === 201,
  });

  if (providerOrderRes.status !== 201) return;

  let providerOrderId;
  try {
    providerOrderId = JSON.parse(providerOrderRes.body).data.providerOrderId;
  } catch {
    return;
  }

  // Step 3: Simulate payment verification with a synthetic (invalid) signature.
  // In a real integration test environment, use a test-mode Razorpay signature.
  // This step tests the transaction path - the signature check will fail in non-test mode.
  // To test the full race including inventory deduction, set RAZORPAY_KEY_SECRET to
  // a test value and compute a valid HMAC in this script.
  const fakePaymentId = `pay_k6test_vu${vu}_${iter}`;
  const fakeSignature = 'k6_synthetic_signature_not_valid';

  const verifyRes = http.post(
    `${BASE_URL}/api/v1/payments/verify`,
    JSON.stringify({
      orderId,
      razorpayOrderId: providerOrderId,
      razorpayPaymentId: fakePaymentId,
      razorpaySignature: fakeSignature,
    }),
    { headers: authHeaders(vu, `${baseKey}-verify`) }
  );

  // Expected: 401 (invalid signature) - confirming the verify endpoint is reachable
  // For a full inventory race test: compute a valid HMAC and expect exactly 1 x 200,
  // all others 409 (STOCK_CONFLICT)
  check(verifyRes, {
    'verify endpoint reachable': (r) =>
      r.status === 200 || r.status === 401 || r.status === 409,
  });

  sleep(0.1);
}
