import { Schema, model, type InferSchemaType } from 'mongoose';

function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    description: { type: String, required: false, default: '' },
    category: { type: String, required: true, index: true },
    isActive: { type: Boolean, default: false, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    ratingAverage: { type: Number, required: true, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, required: true, default: 0, min: 0 },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

productSchema.pre('validate', function (next) {
  if (typeof this.slug === 'string') {
    this.slug = normalizeSlug(this.slug);
  }
  next();
});

productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ isActive: 1, category: 1 });
productSchema.index({ isActive: 1, isArchived: 1 });
productSchema.index({ isActive: 1, isArchived: 1, category: 1, createdAt: -1 });

export type ProductDocument = InferSchemaType<typeof productSchema>;
export const ProductModel = model('Product', productSchema);
