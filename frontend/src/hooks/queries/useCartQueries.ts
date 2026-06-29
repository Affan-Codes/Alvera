import { useQuery } from "@tanstack/react-query";
import { cartService } from "@/services/cart.service";
import { queryKeys } from "@/utils/queryKeys";
import type { ValidateCartItemInput } from "@/types";

export function useCartValidationQuery(items: ValidateCartItemInput[]) {
  return useQuery({
    queryKey: queryKeys.cart.validation(items),
    queryFn: () => cartService.validateCart(items),
    enabled: items.length > 0,
    retry: false,
  });
}
