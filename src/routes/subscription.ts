import { Router, Request, Response, NextFunction } from 'express';
import express from 'express';
import { authenticate } from '../middleware/auth';
import {
    startTrial,
    createAuthCharge,
    verifyAuthCharge,
    cancelSubscription,
    getCurrentSubscription,
    getBillingHistory,
    handleWebhook,
} from '../controllers/subscriptionController';

const router = Router();

// ─── PUBLIC: Razorpay Webhook ─────────────────────────────────────────────────
// Must use express.raw() for correct HMAC signature verification.
// Capture rawBody so controller can access it.
router.post(
    '/razorpay-webhook',
    express.raw({ type: 'application/json' }),
    (req: Request, _res: Response, next: NextFunction) => {
        (req as any).rawBody = req.body.toString('utf8');
        next();
    },
    handleWebhook
);

// ─── AUTHENTICATED: All other subscription routes ─────────────────────────────
router.use(authenticate);

router.post('/start-trial', startTrial);
router.post('/create-auth-charge', createAuthCharge);
router.post('/verify-auth-charge', verifyAuthCharge);
router.post('/cancel', cancelSubscription);
router.get('/current', getCurrentSubscription);
router.get('/billing-history', getBillingHistory);

export default router;
