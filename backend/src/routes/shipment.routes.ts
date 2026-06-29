import { Router } from 'express';
import { getShipmentController } from '../controllers/shipment.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateParams } from '../middlewares/validate.js';
import { shipmentOrderIdParamSchema } from '../validators/shipment.validator.js';

const router = Router();

router.get(
  '/:orderId',
  authenticate,
  validateParams(shipmentOrderIdParamSchema),
  getShipmentController
);

export default router;
