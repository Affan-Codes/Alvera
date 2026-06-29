import { useQuery } from "@tanstack/react-query";
import { catalogService } from "@/services/catalog.service";
import { queryKeys } from "@/utils/queryKeys";

export function useProductsQuery(params?: {
  page?: number;
  limit?: number;
  category?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
}) {
  return useQuery({
    queryKey: [...queryKeys.products.list(), params] as const,
    queryFn: () => catalogService.listProducts(params),
    staleTime: 5 * 60 * 1000,
    placeholderData: (previousData) => previousData,
  });
}

export function useProductBySlugQuery(slug: string) {
  return useQuery({
    queryKey: queryKeys.products.detail(slug),
    queryFn: () => catalogService.getProductBySlug(slug),
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
  });
}

export function useProductReviewsQuery(productId: string, page = 1, limit = 10) {
  return useQuery({
    queryKey: queryKeys.products.reviews(productId, page, limit),
    queryFn: () => catalogService.listReviews(productId, page, limit),
    enabled: Boolean(productId),
    staleTime: 2 * 60 * 1000,
  });
}
