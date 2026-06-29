import { describe, expect, it } from 'vitest';
import { createReviewSchema, moderateReviewSchema } from '../src/validators/review.validator.js';

describe('review validators', () => {
  it('accepts valid review payload', () => {
    const payload = {
      rating: 5,
      title: 'Great quality',
      comment: 'The fit and material quality were excellent for this order.',
    };
    expect(() => createReviewSchema.parse(payload)).not.toThrow();
  });

  it('rejects out-of-range rating', () => {
    const payload = {
      rating: 6,
      title: 'Bad rating',
      comment: 'This should fail due to invalid rating value.',
    };
    expect(() => createReviewSchema.parse(payload)).toThrow();
  });

  it('accepts moderation payload', () => {
    const payload = {
      status: 'APPROVED',
      moderationNote: 'Complies with review policy.',
    };
    expect(() => moderateReviewSchema.parse(payload)).not.toThrow();
  });
});
