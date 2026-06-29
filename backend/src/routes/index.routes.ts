import { Router } from 'express';
import authRoutes from './auth.routes.js';
import orderRoutes from './order.routes.js';
import paymentRoutes from './payment.routes.js';
import refundRoutes from './refund.routes.js';
import webhookRoutes from './webhook.routes.js';
import adminRoutes from './admin.routes.js';
import productRoutes from './product.routes.js';
import inventoryRoutes from './inventory.routes.js';
import shipmentRoutes from './shipment.routes.js';
import reviewRoutes from './review.routes.js';
import userRoutes from './user.routes.js';
import addressRoutes from './address.routes.js';
import locationRoutes from './location.routes.js';
import configRoutes from './config.routes.js';
import cartRoutes from './cart.routes.js';
import couponRoutes from './coupon.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/config', configRoutes);
router.use('/cart', cartRoutes);
router.use('/coupons', couponRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/refunds', refundRoutes);
router.use('/webhooks', webhookRoutes);
router.use('/admin', adminRoutes);
router.use('/products', productRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/shipments', shipmentRoutes);
router.use('/reviews', reviewRoutes);
router.use('/users/me/addresses', addressRoutes);
router.use('/location', locationRoutes);
router.use('/users', userRoutes);

export default router;
