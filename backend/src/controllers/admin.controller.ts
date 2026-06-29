import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import {
  archiveProduct,
  createAdminCoupon,
  commitPendingUploads,
  forceOrderStatus,
  listAdminCoupons,
  getAdminOrder,
  getAdminProduct,
  getAdminUser,
  getDashboardMetrics,
  listAdminInventory,
  listAdminOrders,
  listAdminProducts,
  listAdminUsers,
  listAuditEvents,
  registerPendingUpload,
  runPaymentReconciliation,
  runShipmentReconciliation,
  updateAdminCoupon,
  updateProduct,
  updateUserRole,
  updateUserStatus,
} from '../services/admin.service.js';
import type {
  CommitPendingUploadsInput,
  CreateAdminCouponInput,
  ForceOrderStatusInput,
  DashboardMetricsQuery,
  ListAdminCouponsQuery,
  ListAdminInventoryQuery,
  ListAdminOrdersQuery,
  ListAdminProductsQuery,
  ListAuditEventsQuery,
  ListUsersQuery,
  RegisterPendingUploadInput,
  UpdateAdminCouponInput,
  UpdateProductInput,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from '../validators/admin.validator.js';

export const reconcilePaymentsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await runPaymentReconciliation(req.body as { staleMinutes: number });
    ApiResponse.success(res, result);
  }
);

export const reconcileShipmentsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await runShipmentReconciliation(req.body as { staleMinutes: number });
    ApiResponse.success(res, result);
  }
);

export const getDashboardMetricsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await getDashboardMetrics(req.query as DashboardMetricsQuery);
    ApiResponse.success(res, result);
  }
);

export const listUsersController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await listAdminUsers(req.query as unknown as ListUsersQuery);
    ApiResponse.success(res, result);
  }
);

export const getUserController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await getAdminUser(String(req.params.userId));
    ApiResponse.success(res, result);
  }
);

export const updateUserStatusController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await updateUserStatus(
      String(req.params.userId),
      req.body as UpdateUserStatusInput,
      req.user!.userId,
      req.adminSubRole
    );
    ApiResponse.success(res, result);
  }
);

export const updateUserRoleController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await updateUserRole(
      String(req.params.userId),
      req.body as UpdateUserRoleInput,
      req.user!.userId
    );
    ApiResponse.success(res, result);
  }
);

export const listAdminProductsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await listAdminProducts(
      req.query as unknown as ListAdminProductsQuery
    );
    ApiResponse.success(res, result);
  }
);

export const getAdminProductController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await getAdminProduct(String(req.params.productId));
    ApiResponse.success(res, result);
  }
);

export const updateProductController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await updateProduct(
      String(req.params.productId),
      req.body as UpdateProductInput,
      req.user!.userId
    );
    ApiResponse.success(res, result);
  }
);

export const archiveProductController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await archiveProduct(
      String(req.params.productId),
      String((req.body as { reason: string }).reason),
      req.user!.userId
    );
    ApiResponse.success(res, result);
  }
);

export const listAdminOrdersController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await listAdminOrders(
      req.query as unknown as ListAdminOrdersQuery
    );
    ApiResponse.success(res, result);
  }
);

export const getAdminOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await getAdminOrder(String(req.params.orderId));
    ApiResponse.success(res, result);
  }
);

export const forceOrderStatusController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await forceOrderStatus(
      String(req.params.orderId),
      req.body as ForceOrderStatusInput,
      req.user!.userId
    );
    ApiResponse.success(res, result);
  }
);

export const listAdminInventoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await listAdminInventory(
      req.query as unknown as ListAdminInventoryQuery
    );
    ApiResponse.success(res, result);
  }
);

export const listAuditEventsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await listAuditEvents(
      req.query as unknown as ListAuditEventsQuery
    );
    ApiResponse.success(res, result);
  }
);

export const getAdminCouponsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await listAdminCoupons(
      req.query as unknown as ListAdminCouponsQuery
    );
    ApiResponse.success(res, result);
  }
);

export const createAdminCouponController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await createAdminCoupon(
      req.body as CreateAdminCouponInput,
      req.user!.userId
    );
    ApiResponse.success(res, result, 201);
  }
);

export const updateAdminCouponController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await updateAdminCoupon(
      String(req.params.couponId),
      req.body as UpdateAdminCouponInput,
      req.user!.userId
    );
    ApiResponse.success(res, result);
  }
);

export const registerPendingUploadController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await registerPendingUpload(
      req.body as RegisterPendingUploadInput,
      req.user!.userId
    );
    ApiResponse.success(res, result);
  }
);

export const commitPendingUploadsController = asyncHandler(
  async (req: Request, res: Response) => {
    const input = req.body as CommitPendingUploadsInput;
    await commitPendingUploads(input.publicIds, req.user!.userId);
    ApiResponse.success(res, { success: true });
  }
);
