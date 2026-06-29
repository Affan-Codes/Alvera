import { env } from '../config/env.js';
import { fromStorageUnits } from '../utils/money.js';

export function getCheckoutConfig(): {
  freeShippingThresholdRupees: number;
  flatShippingFeeRupees: number;
  taxRate: number;
} {
  return {
    freeShippingThresholdRupees: fromStorageUnits(env.ORDER_FREE_SHIPPING_THRESHOLD),
    flatShippingFeeRupees: fromStorageUnits(env.ORDER_FLAT_SHIPPING_FEE),
    taxRate: env.ORDER_TAX_RATE,
  };
}
