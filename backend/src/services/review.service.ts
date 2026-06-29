import { Types } from 'mongoose';
import { ORDER_STATUS } from '../constants/order.constants.js';
import { OrderItemModel } from '../models/orderItem.model.js';
import { OrderModel } from '../models/order.model.js';
import { ProductModel } from '../models/product.model.js';
import { ProductReviewModel } from '../models/productReview.model.js';
import { UserModel } from '../models/user.model.js';
import type {
  CreateReviewInput,
  ModerateReviewInput,
  ReviewListQuery,
} from '../validators/review.validator.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import { hashString } from '../utils/crypto.js';
import { writeAuditEvent } from './audit.service.js';

async function ensureEligibleBuyer(userId: string, productId: string): Promise<void> {
  const deliveredOrders = await OrderModel.find({
    userId,
    status: ORDER_STATUS.DELIVERED,
  })
    .select('_id')
    .lean();

  if (deliveredOrders.length === 0) {
    throw new ValidationError('Only delivered-order buyers can review this product');
  }

  const deliveredOrderIds = deliveredOrders.map((order) => order._id);
  const hasItem = await OrderItemModel.findOne({
    orderId: { $in: deliveredOrderIds },
    productId: new Types.ObjectId(productId),
  })
    .select('_id')
    .lean();

  if (!hasItem) {
    throw new ValidationError('Only delivered-order buyers can review this product');
  }
}

async function recalculateProductRatings(productId: string): Promise<void> {
  const stats = await ProductReviewModel.aggregate<{
    _id: Types.ObjectId;
    averageRating: number;
    reviewCount: number;
  }>([
    {
      $match: {
        productId: new Types.ObjectId(productId),
        status: 'APPROVED',
      },
    },
    {
      $group: {
        _id: '$productId',
        averageRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  if (stats.length === 0) {
    await ProductModel.findByIdAndUpdate(productId, {
      $set: { ratingAverage: 0, reviewCount: 0 },
    });
    return;
  }

  const stat = stats[0]!;
  await ProductModel.findByIdAndUpdate(productId, {
    $set: {
      ratingAverage: Math.round((stat.averageRating + Number.EPSILON) * 100) / 100,
      reviewCount: stat.reviewCount,
    },
  });
}

export async function listApprovedReviews(
  productId: string,
  query: ReviewListQuery
): Promise<{
  items: unknown[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const product = await ProductModel.findById(productId).select('_id').lean();
  if (!product) throw new NotFoundError('Product not found');

  const skip = (query.page - 1) * query.limit;
  const filter = { productId, status: 'APPROVED' } as const;
  const [items, total] = await Promise.all([
    ProductReviewModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    ProductReviewModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function createOrUpdateReview(
  userId: string,
  productId: string,
  input: CreateReviewInput
): Promise<unknown> {
  const product = await ProductModel.findById(productId).select('_id isActive').lean();
  if (!product || !product.isActive) {
    throw new NotFoundError('Product not available');
  }

  await ensureEligibleBuyer(userId, productId);

  let review = await ProductReviewModel.findOne({
    productId: product._id,
    userId: new Types.ObjectId(userId),
  });

  if (!review) {
    review = await ProductReviewModel.create({
      productId: product._id,
      userId: new Types.ObjectId(userId),
      rating: input.rating,
      title: input.title,
      comment: input.comment,
      status: 'PENDING',
    });
  } else {
    if (review.status === 'REJECTED') {
      throw new ConflictError('Rejected reviews cannot be edited; create support ticket');
    }
    review.rating = input.rating;
    review.title = input.title;
    review.comment = input.comment;
    review.status = 'PENDING';
    review.approvedAt = null;
    review.rejectedAt = null;
    review.moderationNote = null;
    await review.save();
  }

  await writeAuditEvent({
    eventType: 'PRODUCT_REVIEW_SUBMITTED',
    actorId: userId,
    entityType: 'REVIEW',
    entityId: String(review._id),
    payloadHash: hashString(
      JSON.stringify({
        productId,
        rating: input.rating,
        title: input.title,
      })
    ),
    metadata: {
      productId,
      status: review.status,
    },
  });

  return review.toObject();
}

export async function listPendingReviews(query: ReviewListQuery): Promise<{
  items: unknown[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const skip = (query.page - 1) * query.limit;
  const filter = { status: 'PENDING' } as const;

  const productCollection = ProductModel.collection.name;
  const userCollection = UserModel.collection.name;

  const [items, total] = await Promise.all([
    ProductReviewModel.aggregate([
      { $match: filter },
      { $sort: { createdAt: 1 } },
      { $skip: skip },
      { $limit: query.limit },
      {
        $lookup: {
          from: productCollection,
          localField: 'productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      {
        $lookup: {
          from: userCollection,
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $addFields: {
          productName: { $ifNull: [{ $first: '$product.name' }, null] },
          userEmail: { $ifNull: [{ $first: '$user.email' }, null] },
          userFullName: { $ifNull: [{ $first: '$user.fullName' }, null] },
        },
      },
      { $project: { product: 0, user: 0 } },
    ]),
    ProductReviewModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function moderateReview(
  reviewId: string,
  adminUserId: string,
  input: ModerateReviewInput
): Promise<unknown> {
  const review = await ProductReviewModel.findById(reviewId);
  if (!review) throw new NotFoundError('Review not found');

  review.status = input.status;
  review.moderationNote = input.moderationNote ?? null;
  if (input.status === 'APPROVED') {
    review.approvedAt = new Date();
    review.rejectedAt = null;
  } else {
    review.rejectedAt = new Date();
    review.approvedAt = null;
  }
  await review.save();

  await recalculateProductRatings(String(review.productId));

  await writeAuditEvent({
    eventType: 'PRODUCT_REVIEW_MODERATED',
    actorId: adminUserId,
    entityType: 'REVIEW',
    entityId: String(review._id),
    payloadHash: hashString(
      JSON.stringify({ status: review.status, moderationNote: review.moderationNote })
    ),
    metadata: {
      reviewId,
      status: review.status,
      productId: String(review.productId),
    },
  });

  return review.toObject();
}
