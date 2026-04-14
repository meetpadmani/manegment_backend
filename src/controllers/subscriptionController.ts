import { Request, Response } from 'express';
import crypto from 'crypto';
import { Tenant } from '../models/Tenant';
import { Plan } from '../models/Plan';
import { BillingHistory } from '../models/BillingHistory';
import { Notification } from '../models/Notification';
import { AppError } from '../middleware/error';
import { env } from '../config/env';
import {
    createRazorpayOrder,
    createRazorpaySubscription,
    cancelRazorpaySubscription,
    refundRazorpayPayment,
    verifyPaymentSignature,
    verifyWebhookSignature,
} from '../services/razorpayService';
import {
    sendTrialStartedEmail,
    sendTrialEndingReminderEmail,
    sendPaymentSuccessEmail,
    sendPaymentFailedEmail,
    sendCancellationEmail,
    sendRefundEmail,
} from '../services/emailService';
import { sendWhatsAppMessage } from '../services/whatsappService';

// ─── POST /api/subscription/start-trial ───────────────────────────────────────
export const startTrial = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new AppError('Tenant context required', 403);

    const tenant = await Tenant.findById(tenantId).populate('planId');
    if (!tenant) throw new AppError('Tenant not found', 404);

    const plan = tenant.planId as any;
    if (!plan?.razorpayMonthlyPlanId) {
        // Return a mock subscription ID when Razorpay plan not configured (dev mode)
        console.warn('⚠️  Razorpay plan ID not configured — using mock subscription ID');
        res.json({
            success: true,
            data: { subscriptionId: `mock_sub_${Date.now()}`, devMode: true },
        });
        return;
    }

    // Day 8 = now + 7 days in seconds
    const startAt = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;

    const subscription = await createRazorpaySubscription({
        planId: plan.razorpayMonthlyPlanId,
        startAt,
        tenantId: tenantId.toString(),
        planSlug: tenant.planSlug,
    });

    // Save subscription ID early (verify-auth-charge finalises the rest)
    await Tenant.findByIdAndUpdate(tenantId, {
        razorpaySubscriptionId: subscription.id,
    });

    res.json({ success: true, data: { subscriptionId: subscription.id } });
};

// ─── POST /api/subscription/create-auth-charge ────────────────────────────────
export const createAuthCharge = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new AppError('Tenant context required', 403);

    const tenant = await Tenant.findById(tenantId).populate('planId');
    if (!tenant) throw new AppError('Tenant not found', 404);

    const receipt = `trial_auth_${(tenant._id as any).toString()}_${Date.now()}`;

    const order = await createRazorpayOrder(100, 'INR', receipt, {
        tenantId: tenantId.toString(),
        type: 'trial_auth',
    });

    res.json({
        success: true,
        data: {
            orderId: order.id,
            razorpayKeyId: env.RAZORPAY_KEY_ID,
            amount: 100,
            currency: 'INR',
            tenant: {
                name: tenant.ownerName,
                email: tenant.email,
                phone: tenant.phone,
            },
        },
    });
};

// ─── POST /api/subscription/verify-auth-charge ────────────────────────────────
export const verifyAuthCharge = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new AppError('Tenant context required', 403);

    const { razorpayPaymentId, razorpayOrderId, razorpaySignature, razorpaySubscriptionId } = req.body;

    if (!razorpayPaymentId || !razorpayOrderId || !razorpaySignature) {
        throw new AppError('Payment details required', 400);
    }

    // 1. Verify signature
    const isValid = verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    if (!isValid) throw new AppError('Payment verification failed', 400);

    const tenant = await Tenant.findById(tenantId).populate('planId');
    if (!tenant) throw new AppError('Tenant not found', 404);

    const plan = tenant.planId as any;

    // 2. Immediately refund ₹1
    let refunded = false;
    try {
        await refundRazorpayPayment(razorpayPaymentId, 100);
        refunded = true;
    } catch (err) {
        console.error('⚠️  Refund failed (will retry manually):', err);
    }

    // 3. Compute trial dates
    const trialStartedAt = new Date();
    const trialEndsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // 4. Update Tenant
    await Tenant.findByIdAndUpdate(tenantId, {
        subscriptionStatus: 'trial',
        trialStartedAt,
        trialEndsAt,
        paymentMethodSaved: true,
        authChargePaymentId: razorpayPaymentId,
        authChargeRefunded: refunded,
        ...(razorpaySubscriptionId && { razorpaySubscriptionId }),
    });

    // 5. Log ₹1 auth charge to BillingHistory
    await BillingHistory.create({
        tenantId,
        razorpayPaymentId,
        razorpayOrderId,
        amount: 100,
        currency: 'INR',
        status: refunded ? 'refunded' : 'captured',
        type: 'auth_charge',
        planName: plan?.name || 'Unknown',
        paidAt: new Date(),
    });

    // 6. Send welcome email + WhatsApp
    try {
        await sendTrialStartedEmail({ ...tenant.toObject(), trialStartedAt, trialEndsAt }, plan);
        await sendRefundEmail(tenant);
        await sendWhatsAppMessage(
            tenant.phone,
            `Hi ${tenant.ownerName}! 🎉 Your 7-day free trial for OMNI ${plan?.name || ''} Plan has started.\n\n` +
            `Trial ends: ${trialEndsAt.toLocaleDateString('en-IN')}\n` +
            `On Day 8, ₹${plan?.priceMonthly ? (plan.priceMonthly / 100).toFixed(0) : 'X'} will be auto-charged.\n\n` +
            `The ₹1 authorization charge will be refunded within 2-3 business days.\n\n` +
            `Manage: ${env.FRONTEND_URL}/app/settings`
        );
    } catch (err) {
        console.error('Notification error (non-fatal):', err);
    }

    res.json({
        success: true,
        message: 'Trial activated successfully',
        data: { trialStartedAt, trialEndsAt, refunded },
    });
};

// ─── POST /api/subscription/cancel ────────────────────────────────────────────
export const cancelSubscription = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new AppError('Tenant context required', 403);

    const tenant = await Tenant.findById(tenantId).populate('planId');
    if (!tenant) throw new AppError('Tenant not found', 404);

    const plan = tenant.planId as any;

    // Cancel on Razorpay
    if (tenant.razorpaySubscriptionId && !tenant.razorpaySubscriptionId.startsWith('mock_')) {
        try {
            await cancelRazorpaySubscription(tenant.razorpaySubscriptionId);
        } catch (err) {
            console.error('Razorpay cancel error:', err);
        }
    }

    // Access until = currentPeriodEnd or trialEndsAt
    const accessUntil = tenant.currentPeriodEnd || tenant.trialEndsAt || new Date();

    await Tenant.findByIdAndUpdate(tenantId, {
        subscriptionStatus: 'cancelled',
        cancellationDate: new Date(),
        accessUntil,
    });

    // Notify
    try {
        await sendCancellationEmail(tenant, accessUntil);
        await sendWhatsAppMessage(
            tenant.phone,
            `Hi ${tenant.ownerName}, your OMNI subscription has been cancelled.\n` +
            `You retain access until ${accessUntil.toLocaleDateString('en-IN')}.\n` +
            `No further charges. We hope to see you again!`
        );
    } catch (err) {
        console.error('Cancel notification error (non-fatal):', err);
    }

    res.json({
        success: true,
        message: 'Subscription cancelled',
        data: { accessUntil },
    });
};

// ─── GET /api/subscription/current ────────────────────────────────────────────
export const getCurrentSubscription = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.user?.tenantId;

    // Super admin without tenant context — return empty subscription data
    if (!tenantId) {
        res.json({ success: true, data: { plan: null, subscription: null } });
        return;
    }

    const tenant = await Tenant.findById(tenantId).populate('planId');
    if (!tenant) throw new AppError('Tenant not found', 404);

    const plan = tenant.planId as any;

    // Calculate days remaining in trial
    let trialDaysRemaining: number | null = null;
    if (tenant.subscriptionStatus === 'trial' && tenant.trialEndsAt) {
        const msLeft = tenant.trialEndsAt.getTime() - Date.now();
        trialDaysRemaining = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
    }

    res.json({
        success: true,
        data: {
            plan: {
                id: plan?._id,
                name: plan?.name,
                slug: plan?.slug,
                priceMonthly: plan?.priceMonthly,
                priceYearly: plan?.priceYearly,
                limits: plan?.limits,
            },
            subscription: {
                status: tenant.subscriptionStatus,
                trialStartedAt: tenant.trialStartedAt,
                trialEndsAt: tenant.trialEndsAt,
                trialDaysRemaining,
                currentPeriodStart: tenant.currentPeriodStart,
                currentPeriodEnd: tenant.currentPeriodEnd,
                paymentMethodSaved: tenant.paymentMethodSaved,
                lastPaymentAt: tenant.lastPaymentAt,
                lastPaymentAmount: tenant.lastPaymentAmount,
                accessUntil: tenant.accessUntil,
                cancellationDate: tenant.cancellationDate,
            },
        },
    });
};

// ─── GET /api/subscription/billing-history ────────────────────────────────────
export const getBillingHistory = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.user?.tenantId;

    // Super admin without tenant context — return empty history
    if (!tenantId) {
        res.json({ success: true, data: { history: [] } });
        return;
    }

    const history = await BillingHistory.find({ tenantId }).sort({ createdAt: -1 }).limit(50);

    res.json({ success: true, data: { history } });
};

// ─── POST /api/subscription/razorpay-webhook ──────────────────────────────────
// NOTE: This route uses express.raw() — registered before express.json()
export const handleWebhook = async (req: Request, res: Response): Promise<void> => {
    const signature = req.headers['x-razorpay-signature'] as string;
    const rawBody = (req as any).rawBody || req.body.toString();

    // Verify signature
    if (!verifyWebhookSignature(rawBody, signature)) {
        res.status(400).json({ success: false, message: 'Invalid signature' });
        return;
    }

    let event: any;
    try {
        event = JSON.parse(rawBody);
    } catch {
        res.status(400).json({ success: false, message: 'Invalid JSON body' });
        return;
    }

    const eventType: string = event.event;
    console.log(`🔔 Razorpay webhook: ${eventType}`);

    try {
        switch (eventType) {
            case 'subscription.charged':
                await handleSubscriptionCharged(event);
                break;
            case 'subscription.payment.failed':
                await handlePaymentFailed(event);
                break;
            case 'subscription.cancelled':
                await handleSubscriptionCancelled(event);
                break;
            case 'subscription.paused':
                await handleSubscriptionPaused(event);
                break;
            case 'subscription.resumed':
                await handleSubscriptionResumed(event);
                break;
            default:
                console.log(`Unhandled webhook event: ${eventType}`);
        }
    } catch (err) {
        console.error(`Webhook handler error for ${eventType}:`, err);
    }

    res.json({ success: true });
};

// ─── Webhook Sub-handlers ─────────────────────────────────────────────────────

async function handleSubscriptionCharged(event: any) {
    const sub = event.payload?.subscription?.entity;
    const payment = event.payload?.payment?.entity;
    if (!sub?.id || !payment?.id) return;

    const tenant = await Tenant.findOne({ razorpaySubscriptionId: sub.id }).populate('planId');
    if (!tenant) { console.warn('Tenant not found for subscription:', sub.id); return; }

    const plan = tenant.planId as any;

    await Tenant.findByIdAndUpdate(tenant._id, {
        subscriptionStatus: 'active',
        currentPeriodStart: sub.current_start ? new Date(sub.current_start * 1000) : undefined,
        currentPeriodEnd: sub.current_end ? new Date(sub.current_end * 1000) : undefined,
        lastPaymentAt: new Date(),
        lastPaymentAmount: payment.amount,
        isActive: true,
    });

    await BillingHistory.create({
        tenantId: tenant._id,
        razorpayPaymentId: payment.id,
        razorpaySubscriptionId: sub.id,
        amount: payment.amount,
        currency: payment.currency || 'INR',
        status: 'captured',
        type: 'subscription',
        planName: plan?.name || 'Plan',
        billingPeriodStart: sub.current_start ? new Date(sub.current_start * 1000) : undefined,
        billingPeriodEnd: sub.current_end ? new Date(sub.current_end * 1000) : undefined,
        paidAt: new Date(),
    });

    try {
        await sendPaymentSuccessEmail(tenant, payment.amount, plan);
        await sendWhatsAppMessage(
            tenant.phone,
            `✅ Payment of ₹${(payment.amount / 100).toFixed(2)} received for your OMNI ${plan?.name || ''} Plan.\n` +
            `Thank you! Your subscription remains active.`
        );
    } catch (err) { console.error('Payment success notification error:', err); }
}

async function handlePaymentFailed(event: any) {
    const sub = event.payload?.subscription?.entity;
    const payment = event.payload?.payment?.entity;
    if (!sub?.id) return;

    const tenant = await Tenant.findOne({ razorpaySubscriptionId: sub.id }).populate('planId');
    if (!tenant) return;

    const plan = tenant.planId as any;

    await Tenant.findByIdAndUpdate(tenant._id, { subscriptionStatus: 'past_due' });

    await BillingHistory.create({
        tenantId: tenant._id,
        razorpayPaymentId: payment?.id || `failed_${Date.now()}`,
        razorpaySubscriptionId: sub.id,
        amount: payment?.amount || (plan?.priceMonthly || 0),
        currency: 'INR',
        status: 'failed',
        type: 'subscription',
        planName: plan?.name || 'Plan',
    });

    // Create high-priority in-app notification
    await Notification.create({
        tenantId: tenant._id,
        title: '⚠️ Payment Failed',
        message: `Your subscription payment failed. Please update your payment method to avoid suspension.`,
        type: 'alert',
        isRead: false,
    }).catch(() => {});

    try {
        await sendPaymentFailedEmail(tenant, plan?.priceMonthly || 0);
        await sendWhatsAppMessage(
            tenant.phone,
            `❌ Your OMNI subscription payment failed.\n` +
            `Please update your payment method to avoid suspension.\n` +
            `Visit: ${env.FRONTEND_URL}/app/settings`
        );
    } catch (err) { console.error('Payment failed notification error:', err); }
}

async function handleSubscriptionCancelled(event: any) {
    const sub = event.payload?.subscription?.entity;
    if (!sub?.id) return;

    const tenant = await Tenant.findOne({ razorpaySubscriptionId: sub.id });
    if (!tenant) return;

    const accessUntil = sub.current_end ? new Date(sub.current_end * 1000) : tenant.accessUntil || new Date();

    await Tenant.findByIdAndUpdate(tenant._id, {
        subscriptionStatus: 'cancelled',
        cancellationDate: new Date(),
        accessUntil,
    });

    try {
        await sendCancellationEmail(tenant, accessUntil);
    } catch (err) { console.error('Cancellation email error:', err); }
}

async function handleSubscriptionPaused(event: any) {
    const sub = event.payload?.subscription?.entity;
    if (!sub?.id) return;
    await Tenant.findOneAndUpdate({ razorpaySubscriptionId: sub.id }, { subscriptionStatus: 'suspended' });
}

async function handleSubscriptionResumed(event: any) {
    const sub = event.payload?.subscription?.entity;
    if (!sub?.id) return;
    await Tenant.findOneAndUpdate({ razorpaySubscriptionId: sub.id }, { subscriptionStatus: 'active', isActive: true });
}
