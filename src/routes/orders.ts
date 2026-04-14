import { Router } from 'express';
import { listOrders, getOrder, createOrder, updateOrderStatus, setupRecurringOrder } from '../controllers/orderController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', listOrders);
router.get('/:id', getOrder);
router.post('/', createOrder);
router.patch('/:id/status', updateOrderStatus);
router.post('/:id/recurring', setupRecurringOrder);

export default router;
