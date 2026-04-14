import { Router } from 'express';
import { recordPayment, getPayments, createRazorpayPaymentOrder, verifyRazorpayPayment, generateUpiQr } from '../controllers/paymentController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', getPayments);
router.post('/', recordPayment);
router.post('/razorpay/create', createRazorpayPaymentOrder);
router.post('/razorpay/verify', verifyRazorpayPayment);
router.get('/upi-qr/:orderId', generateUpiQr);

export default router;
