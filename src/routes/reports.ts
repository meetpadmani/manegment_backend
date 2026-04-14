import { Router } from 'express';
import { getGstr1, getProfitLoss, getAgingReport, exportGstr1Excel, exportGstr1Csv, exportTallyXml, getStockValuationReport, exportTallyStockXml } from '../controllers/reportController';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';

const router = Router();
router.use(authenticate, authorize('tenant_admin', 'tenant_manager'));

router.get('/gstr1', getGstr1);
router.get('/gstr1/excel', exportGstr1Excel);
router.get('/gstr1/csv', exportGstr1Csv);
router.get('/profit-loss', getProfitLoss);
router.get('/aging', getAgingReport);
router.get('/stock-valuation', getStockValuationReport);
router.get('/tally/vouchers', exportTallyXml);
router.get('/tally/stock', exportTallyStockXml);

export default router;
