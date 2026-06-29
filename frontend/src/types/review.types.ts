import type { ReviewStatus } from "@/types/enums";

export interface ProductReview {
  _id: string;
  productId: string;
  userId: string;
  productName?: string | null;
  userEmail?: string | null;
  userFullName?: string | null;
  rating: number;
  title: string;
  comment: string;
  status: ReviewStatus;
  moderationNote: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ReviewListResponse {
  items: ProductReview[];
  pagination: ReviewPagination;
}

export interface UpsertReviewPayload {
  rating: number;
  title: string;
  comment: string;
}

export interface ModerateReviewPayload {
  status: Extract<ReviewStatus, "APPROVED" | "REJECTED">;
  moderationNote?: string;
}
