import { useMutation, useQueryClient } from "@tanstack/react-query";
import { catalogService } from "@/services/catalog.service";
import { queryKeys } from "@/utils/queryKeys";
import { toast } from "@/utils/toast";

export function useUpsertReviewMutation(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { rating: number; title: string; comment: string }) =>
      catalogService.upsertReview(productId, payload),
    onSuccess: async () => {
      toast.success("Review submitted", "Your review is pending moderation.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
    },
  });
}
