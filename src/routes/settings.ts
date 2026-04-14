import { Router } from 'express';
import { getSettings, updateSettings, uploadLogo, getAuditLogs } from '../controllers/settingsController';
import { authorize } from '../middleware/rbac';

const router = Router();

router.get('/', getSettings);
router.put('/', authorize('tenant_admin'), uploadLogo, updateSettings);
router.get('/audit-logs', authorize('tenant_admin'), getAuditLogs);

export default router;
