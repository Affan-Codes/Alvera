export function toStorageUnits(rupees: number): number {
  return Math.round(rupees * 100);
}

export function fromStorageUnits(paise: number): number {
  return paise / 100;
}

export function computeTaxPaise(subtotalPaise: number, taxRate: number): number {
  return Math.round(subtotalPaise * taxRate);
}

export function computeShippingPaise(
  subtotalPaise: number,
  freeThresholdPaise: number,
  flatShippingFeePaise: number
): number {
  if (subtotalPaise >= freeThresholdPaise) return 0;
  return Math.round(flatShippingFeePaise);
}
