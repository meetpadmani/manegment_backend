import { Router } from 'express';
import { listSuppliers, getSupplier, createSupplier, updateSupplier, deleteSupplier, listPurchaseOrders, createPurchaseOrder, updatePurchaseOrder, receivePurchaseOrder } from '../controllers/supplierController';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();
router.use(authenticate);

// Suppliers
router.get('/', listSuppliers);
router.get('/:id', getSupplier);
router.post('/', authorize('tenant_admin', 'tenant_manager'), createSupplier);
router.put('/:id', authorize('tenant_admin', 'tenant_manager'), updateSupplier);
router.delete('/:id', authorize('tenant_admin', 'tenant_manager'), deleteSupplier);

// Purchase Orders
router.get('/purchase-orders/list', listPurchaseOrders);
router.post('/purchase-orders', authorize('tenant_admin', 'tenant_manager'), createPurchaseOrder);
router.put('/purchase-orders/:id', authorize('tenant_admin', 'tenant_manager'), updatePurchaseOrder);
router.post('/purchase-orders/:id/receive', authorize('tenant_admin', 'tenant_manager'), receivePurchaseOrder);

export default router;
