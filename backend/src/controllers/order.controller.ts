import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';
import {
  cancelOrder,
  createOrder,
  getOrderForUser,
  getOrderTimeline,
  listMyOrders,
  requestReturn,
} from '../services/order.service.js';
import type {
  CreateOrderInput,
  ListMyOrdersQueryInput,
} from '../validators/order.validator.js';

export const createOrderController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const body = req.body as CreateOrderInput;
  const order = await createOrder(req.user.userId, body);
  ApiResponse.success(res, order, 201);
});

export const getMyOrdersController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const { page, limit } = req.query as unknown as ListMyOrdersQueryInput;
  const orders = await listMyOrders(req.user.userId, page, limit);
  ApiResponse.success(res, orders);
});

export const getOrderController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const orderId = String(req.params.orderId);
  const isAdmin = req.user.role === 'ADMIN';
  const order = await getOrderForUser(orderId, req.user.userId, isAdmin);
  ApiResponse.success(res, order);
});

export const cancelOrderController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const orderId = String(req.params.orderId);
  await cancelOrder(orderId, req.user.userId);
  ApiResponse.success(res, { message: 'Order cancelled' });
});

export const getOrderTimelineController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const orderId = String(req.params.orderId);
    const isAdmin = req.user.role === 'ADMIN';
    const timeline = await getOrderTimeline(orderId, req.user.userId, isAdmin);
    ApiResponse.success(res, { timeline });
  }
);

export const requestReturnController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const orderId = String(req.params.orderId);
  await requestReturn(orderId, req.user.userId);
  ApiResponse.success(res, { message: 'Return request submitted' });
});
