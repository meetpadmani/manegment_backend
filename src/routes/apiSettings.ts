import { Router } from 'express';
import { getApiSettings, updateApiSettings, testEmailConfig } from '../controllers/apiSettingsController';

const router = Router();

router.get('/', getApiSettings);
router.put('/', updateApiSettings);
router.post('/test-email', testEmailConfig);

export default router;
