import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';
import {
  createOrUpdateReview,
  listApprovedReviews,
  listPendingReviews,
  moderateReview,
} from '../services/review.service.js';
import type {
  CreateReviewInput,
  ModerateReviewInput,
  ReviewListQuery,
} from '../validators/review.validator.js';

export const listProductReviewsController = asyncHandler(
  async (req: Request, res: Response) => {
    const productId = String(req.params.productId);
    const query = req.query as unknown as ReviewListQuery;
    const result = await listApprovedReviews(productId, query);
    ApiResponse.success(res, result);
  }
);

export const upsertProductReviewController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const productId = String(req.params.productId);
    const body = req.body as CreateReviewInput;
    const result = await createOrUpdateReview(req.user.userId, productId, body);
    ApiResponse.success(res, result, 201);
  }
);

export const listPendingReviewsController = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ReviewListQuery;
    const result = await listPendingReviews(query);
    ApiResponse.success(res, result);
  }
);

export const moderateReviewController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const reviewId = String(req.params.reviewId);
    const body = req.body as ModerateReviewInput;
    const result = await moderateReview(reviewId, req.user.userId, body);
    ApiResponse.success(res, result);
  }
);
