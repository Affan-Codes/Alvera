export function createIdempotencyKey(prefix: string): string {
  const entropy =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return `${prefix}-${entropy}`;
}

interface CheckoutOrderItemKeyInput {
  variantId: string;
  quantity: number;
}

interface CheckoutOrderTotalsKeyInput {
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
}

interface CheckoutOrderKeyInput {
  items: CheckoutOrderItemKeyInput[];
  addressId: string;
  couponCode?: string;
  clientTotals?: CheckoutOrderTotalsKeyInput;
}

function toPaiseSegment(value: number | undefined): string {
  if (value === undefined) {
    return "";
  }

  return String(Math.round(value * 100));
}

export function createCheckoutOrderIdempotencyKey(payload: CheckoutOrderKeyInput): string {
  const params = new URLSearchParams();
  params.set("addressId", payload.addressId);

  if (payload.couponCode?.trim()) {
    params.set("couponCode", payload.couponCode.trim().toUpperCase());
  }

  if (payload.clientTotals) {
    params.set("subtotal", toPaiseSegment(payload.clientTotals.subtotal));
    params.set("taxAmount", toPaiseSegment(payload.clientTotals.taxAmount));
    params.set("shippingAmount", toPaiseSegment(payload.clientTotals.shippingAmount));
    params.set("totalAmount", toPaiseSegment(payload.clientTotals.totalAmount));
  }

  const normalizedItems = [...payload.items].sort((left, right) =>
    left.variantId.localeCompare(right.variantId)
  );

  for (const item of normalizedItems) {
    params.append("item", `${item.variantId}:${item.quantity}`);
  }

  return `order-create-${params.toString()}`;
}
