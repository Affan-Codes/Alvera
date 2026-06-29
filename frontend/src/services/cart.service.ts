import { cartApi } from "@/api/cart.api";
import type { ValidateCartItemInput, ValidateCartResponse } from "@/types";

export const cartService = {
  validateCart: (items: ValidateCartItemInput[]): Promise<ValidateCartResponse> =>
    cartApi.validateCart(items),
};
