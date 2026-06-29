import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import {
  createVariantImageUploadSignature,
  createProduct,
  createVariant,
  deleteVariant,
  getProductBySlug,
  listProducts,
  updateVariant,
} from '../services/product.service.js';
import type {
  CreateProductInput,
  CreateVariantInput,
  CreateVariantUploadSignatureInput,
  DeleteVariantInput,
  ListProductsQuery,
  UpdateVariantInput,
} from '../validators/product.validator.js';

export const listProductsController = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListProductsQuery;
    const products = await listProducts(query);
    ApiResponse.success(res, products);
  }
);

export const getProductController = asyncHandler(
  async (req: Request, res: Response) => {
    const product = await getProductBySlug(String(req.params.slug));
    ApiResponse.success(res, product);
  }
);

export const createProductController = asyncHandler(
  async (req: Request, res: Response) => {
    const product = await createProduct(req.body as CreateProductInput, req.user!.userId);
    ApiResponse.success(res, product, 201);
  }
);

export const createVariantController = asyncHandler(
  async (req: Request, res: Response) => {
    const variant = await createVariant(
      String(req.params.productId),
      req.body as CreateVariantInput,
      req.user!.userId
    );
    ApiResponse.success(res, variant, 201);
  }
);

export const updateVariantController = asyncHandler(
  async (req: Request, res: Response) => {
    const variant = await updateVariant(
      String(req.params.productId),
      String(req.params.variantId),
      req.body as UpdateVariantInput,
      req.user!.userId
    );
    ApiResponse.success(res, variant);
  }
);

export const deleteVariantController = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteVariant(
      String(req.params.productId),
      String(req.params.variantId),
      req.body as DeleteVariantInput,
      req.user!.userId
    );
    ApiResponse.success(res, { message: 'Variant deleted successfully' });
  }
);

export const createVariantUploadSignatureController = asyncHandler(
  async (req: Request, res: Response) => {
    const signature = await createVariantImageUploadSignature(
      req.body as CreateVariantUploadSignatureInput
    );
    ApiResponse.success(res, signature);
  }
);
