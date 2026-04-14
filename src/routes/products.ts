import { Router } from 'express';
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct, lookupBarcode, adjustStock, getStockHistory, getLowStockProducts, getCategories } from '../controllers/productController';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();
router.use(authenticate);

router.get('/', listProducts);
router.get('/low-stock', getLowStockProducts);
router.get('/categories', getCategories);
router.get('/barcode/:barcode', lookupBarcode);
router.get('/:id', getProduct);
router.post('/', authorize('tenant_admin', 'tenant_manager'), createProduct);
router.put('/:id', authorize('tenant_admin', 'tenant_manager'), updateProduct);
router.delete('/:id', authorize('tenant_admin', 'tenant_manager'), deleteProduct);

router.post('/stock/adjust', authorize('tenant_admin', 'tenant_manager'), adjustStock);
router.get('/stock/history/:productId', getStockHistory);
router.get('/stock/history', getStockHistory);

export default router;
