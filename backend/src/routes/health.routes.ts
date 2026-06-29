import { Router } from 'express';
import {
  livenessController,
  readinessController,
} from '../controllers/health.controller.js';

const router = Router();

router.get('/', livenessController);
router.get('/ready', readinessController);

export default router;
