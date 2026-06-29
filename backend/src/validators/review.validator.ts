import { z } from 'zod';
const objectIdRegex = /^[a-f\d]{24}$/i;

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().min(3).max(120),
  comment: z.string().min(10).max(1000),
});

export const moderateReviewSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  moderationNote: z.string().min(3).max(500).optional(),
});

export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
});

export const reviewIdParamSchema = z
  .object({
    reviewId: z.string().regex(objectIdRegex, 'Invalid review identifier'),
  })
  .strict();

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type ModerateReviewInput = z.infer<typeof moderateReviewSchema>;
export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;
