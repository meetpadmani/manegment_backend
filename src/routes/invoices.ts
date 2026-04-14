import { Router } from 'express';
import { downloadInvoicePdf, downloadThermalReceipt, previewInvoice } from '../controllers/invoiceController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/:orderId/pdf', downloadInvoicePdf);
router.get('/:orderId/thermal', downloadThermalReceipt);
router.get('/:orderId/preview', previewInvoice);

export default router;
