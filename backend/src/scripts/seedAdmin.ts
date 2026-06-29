import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { USER_ROLES } from '../constants/auth.constants.js';
import { ADMIN_SUB_ROLES } from '../constants/rbac.constants.js';
import { AdminProfileModel } from '../models/adminProfile.model.js';
import { InventoryModel } from '../models/inventory.model.js';
import { ProductModel } from '../models/product.model.js';
import { ProductVariantModel } from '../models/productVariant.model.js';
import { UserModel } from '../models/user.model.js';
import { logger } from '../utils/logger.js';

const adminEmail =
  process.env.SEED_ADMIN_EMAIL ?? "admin@aayeshacollections.local";
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';
const adminFullName =
  process.env.SEED_ADMIN_FULL_NAME ?? "AayeshaCollections Admin";

const mockProducts: Array<{
  name: string;
  slug: string;
  description: string;
  category: string;
  variants: Array<{
    sku: string;
    size: string;
    color: string;
    price: number;
    salePrice?: number;
    stock: number;
  }>;
}> = [
  {
    name: 'Noor Embroidered Kurta Set',
    slug: 'noor-embroidered-kurta-set',
    description:
      'A soft festive kurta set with subtle embroidery and flowing drape for elegant day-to-evening wear.',
    category: 'Ethnic Sets',
    variants: [
      {
        sku: 'ALV-NOOR-S-BLUSH',
        size: 'S',
        color: 'Blush',
        price: 249900,
        salePrice: 229900,
        stock: 18,
      },
      {
        sku: 'ALV-NOOR-M-BLUSH',
        size: 'M',
        color: 'Blush',
        price: 249900,
        salePrice: 229900,
        stock: 24,
      },
      {
        sku: 'ALV-NOOR-L-EMERALD',
        size: 'L',
        color: 'Emerald',
        price: 259900,
        salePrice: 239900,
        stock: 20,
      },
    ],
  },
  {
    name: 'Saira Contemporary Co-ord',
    slug: 'saira-contemporary-coord',
    description:
      'A contemporary co-ord with tailored comfort and premium finish for effortless modern styling.',
    category: 'Co-ords',
    variants: [
      {
        sku: 'ALV-SAIRA-S-IVORY',
        size: 'S',
        color: 'Ivory',
        price: 219900,
        salePrice: 199900,
        stock: 14,
      },
      {
        sku: 'ALV-SAIRA-M-IVORY',
        size: 'M',
        color: 'Ivory',
        price: 219900,
        salePrice: 199900,
        stock: 21,
      },
      {
        sku: 'ALV-SAIRA-L-WINE',
        size: 'L',
        color: 'Wine',
        price: 229900,
        salePrice: 209900,
        stock: 12,
      },
    ],
  },
  {
    name: 'Ziya Festive Anarkali',
    slug: 'ziya-festive-anarkali',
    description:
      'A premium festive anarkali silhouette designed with graceful flare and statement color depth.',
    category: 'Festive Wear',
    variants: [
      {
        sku: 'ALV-ZIYA-M-RUBY',
        size: 'M',
        color: 'Ruby',
        price: 319900,
        salePrice: 299900,
        stock: 16,
      },
      {
        sku: 'ALV-ZIYA-L-RUBY',
        size: 'L',
        color: 'Ruby',
        price: 319900,
        salePrice: 299900,
        stock: 11,
      },
      {
        sku: 'ALV-ZIYA-XL-MIDNIGHT',
        size: 'XL',
        color: 'Midnight',
        price: 329900,
        salePrice: 309900,
        stock: 9,
      },
    ],
  },
  {
    name: 'Meher Chikankari Straight Suit',
    slug: 'meher-chikankari-straight-suit',
    description:
      'Refined chikankari suit set with airy comfort and polished detail for day celebrations.',
    category: 'Ethnic Sets',
    variants: [
      {
        sku: 'ALV-MEHER-S-PEARL',
        size: 'S',
        color: 'Pearl',
        price: 279900,
        salePrice: 259900,
        stock: 17,
      },
      {
        sku: 'ALV-MEHER-M-PEARL',
        size: 'M',
        color: 'Pearl',
        price: 279900,
        salePrice: 259900,
        stock: 19,
      },
      {
        sku: 'ALV-MEHER-L-MAUVE',
        size: 'L',
        color: 'Mauve',
        price: 289900,
        salePrice: 269900,
        stock: 13,
      },
    ],
  },
  {
    name: 'Abeer Minimal Linen Co-ord',
    slug: 'abeer-minimal-linen-coord',
    description:
      'Soft-structure linen co-ord crafted for elevated comfort and understated premium styling.',
    category: 'Co-ords',
    variants: [
      {
        sku: 'ALV-ABEER-S-SAND',
        size: 'S',
        color: 'Sand',
        price: 239900,
        salePrice: 219900,
        stock: 22,
      },
      {
        sku: 'ALV-ABEER-M-SAND',
        size: 'M',
        color: 'Sand',
        price: 239900,
        salePrice: 219900,
        stock: 20,
      },
      {
        sku: 'ALV-ABEER-L-OLIVE',
        size: 'L',
        color: 'Olive',
        price: 249900,
        salePrice: 229900,
        stock: 14,
      },
    ],
  },
  {
    name: 'Rhea Evening Drape Dress',
    slug: 'rhea-evening-drape-dress',
    description:
      'Contemporary drape dress with fluid movement and rich finish for evening occasions.',
    category: 'Occasion Wear',
    variants: [
      {
        sku: 'ALV-RHEA-S-ROSEWOOD',
        size: 'S',
        color: 'Rosewood',
        price: 349900,
        salePrice: 329900,
        stock: 10,
      },
      {
        sku: 'ALV-RHEA-M-ROSEWOOD',
        size: 'M',
        color: 'Rosewood',
        price: 349900,
        salePrice: 329900,
        stock: 12,
      },
      {
        sku: 'ALV-RHEA-L-ONYX',
        size: 'L',
        color: 'Onyx',
        price: 359900,
        salePrice: 339900,
        stock: 8,
      },
    ],
  },
];

async function clearAllCollections(): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection not initialized');
  }

  const collections = await db.collections();
  for (const collection of collections) {
    if (collection.collectionName.startsWith('system.')) {
      continue;
    }
    await collection.deleteMany({});
  }
}

async function seedMockProducts(): Promise<void> {
  for (const item of mockProducts) {
    const product = await ProductModel.create({
      name: item.name,
      slug: item.slug,
      description: item.description,
      category: item.category,
      isActive: true,
      ratingAverage: 0,
      reviewCount: 0,
    });

    for (const variant of item.variants) {
      const variantId = new mongoose.Types.ObjectId();
      const folderPrefix = `products/${String(product._id)}/variants/${String(variantId)}/`;
      const thumbnailPublicId = `${folderPrefix}thumbnail`;
      const imageOnePublicId = `${folderPrefix}gallery-1`;
      const imageTwoPublicId = `${folderPrefix}gallery-2`;
      const createdVariant = await ProductVariantModel.create({
        _id: variantId,
        productId: product._id,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        price: variant.price,
        salePrice: variant.salePrice ?? null,
        thumbnailUrl: `https://res.cloudinary.com/demo/image/upload/v1/${thumbnailPublicId}.jpg`,
        thumbnailPublicId,
        images: [
          {
            url: `https://res.cloudinary.com/demo/image/upload/v1/${imageOnePublicId}.jpg`,
            publicId: imageOnePublicId,
            alt: `${item.name} ${variant.color} front view`,
            position: 1,
          },
          {
            url: `https://res.cloudinary.com/demo/image/upload/v1/${imageTwoPublicId}.jpg`,
            publicId: imageTwoPublicId,
            alt: `${item.name} ${variant.color} detail view`,
            position: 2,
          },
        ],
        isActive: true,
      });

      await InventoryModel.create({
        variantId: createdVariant._id,
        stock: variant.stock,
        version: 0,
      });
    }
  }
}

async function seedAdmin(): Promise<void> {
  await connectDatabase();

  try {
    await clearAllCollections();

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const adminUser = await UserModel.create({
      email: adminEmail,
      fullName: adminFullName,
      passwordHash,
      role: USER_ROLES.ADMIN,
      isEmailVerified: true,
      isPhoneVerified: true,
      status: 'ACTIVE',
    });

    await AdminProfileModel.updateOne(
      { userId: adminUser._id },
      {
        $set: {
          subRole: ADMIN_SUB_ROLES.SUPER_ADMIN,
          grantedBy: adminUser._id,
          grantedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await seedMockProducts();

    logger.info('Database reset and admin user seeded', {
      adminUserId: String(adminUser._id),
      adminEmail,
      adminFullName,
      adminPassword,
      productCount: mockProducts.length,
      variantCount: mockProducts.reduce((acc, item) => acc + item.variants.length, 0),
    });
  } finally {
    await disconnectDatabase();
  }
}

seedAdmin()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    logger.error('Admin seed failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  });
