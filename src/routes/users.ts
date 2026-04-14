import { Router } from 'express';
import { listUsers, getUser, updateUser, deleteUser } from '../controllers/userController';
import { register } from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();
router.use(authenticate, authorize('tenant_admin'));

router.get('/', listUsers);
router.get('/:id', getUser);
router.post('/', register); // Admin creating users
router.put('/:id', updateUser);
router.delete('/:id', deleteUser);

export default router;
