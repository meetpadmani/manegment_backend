import { Router } from 'express';
import { getDashboardKpis, getDailyRevenueTrend, getMonthlyRevenue, getTopProducts, getTopCustomers, getPaymentBreakdown, getOrderStatusBreakdown, getStockValuation } from '../controllers/analyticsController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/dashboard', getDashboardKpis);
router.get('/revenue/daily', getDailyRevenueTrend);
router.get('/revenue/monthly', getMonthlyRevenue);
router.get('/top-products', getTopProducts);
router.get('/top-customers', getTopCustomers);
router.get('/payment-breakdown', getPaymentBreakdown);
router.get('/order-status', getOrderStatusBreakdown);
router.get('/stock-valuation', getStockValuation);

export default router;
