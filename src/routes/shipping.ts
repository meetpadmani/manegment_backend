import { Router } from 'express';
import { createShipmentFromOrder, trackShipment } from '../controllers/shippingController';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();
router.use(authenticate);

router.post('/create/:orderId', authorize('tenant_admin', 'tenant_manager'), createShipmentFromOrder);
router.get('/track/:awbNumber', trackShipment);

export default router;
