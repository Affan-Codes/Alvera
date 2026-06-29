import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { getShipmentByOrder } from '../services/shipment.service.js';
import { OrderModel } from '../models/order.model.js';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors.js';

export const getShipmentController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const orderId = String(req.params.orderId);
    const order = await OrderModel.findById(orderId).select('userId').lean();
    if (!order) throw new NotFoundError('Order not found');
    const isAdmin = req.user.role === 'ADMIN';
    if (!isAdmin && String(order.userId) !== req.user.userId) {
      throw new ForbiddenError('Access denied');
    }
    const shipment = await getShipmentByOrder(orderId);
    ApiResponse.success(res, { shipment });
  }
);
