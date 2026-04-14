import { Router } from 'express';
import { listReturns, processReturn } from '../controllers/returnController';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();
router.use(authenticate);

router.get('/', listReturns);
router.post('/', authorize('tenant_admin', 'tenant_manager'), processReturn);

export default router;
