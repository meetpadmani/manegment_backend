import Razorpay from 'razorpay';
import crypto from 'crypto';
import { env } from '../config/env';

let razorpayInstance: Razorpay | null = null;

export function getRazorpay(): Razorpay | null {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
        console.warn('⚠️  Razorpay credentials not configured');
        return null;
    }
    if (!razorpayInstance) {
        razorpayInstance = new Razorpay({
            key_id: env.RAZORPAY_KEY_ID,
            key_secret: env.RAZORPAY_KEY_SECRET,
        });
    }
    return razorpayInstance;
}

/** Create a standard Razorpay order (used for ₹1 auth charge) */
export async function createRazorpayOrder(
    amountInPaise: number,
    currency: string = 'INR',
    receipt: string,
    notes: Record<string, string> = {}
): Promise<any> {
    const rp = getRazorpay();
    if (!rp) throw new Error('Razorpay not configured');
    return await rp.orders.create({ amount: amountInPaise, currency, receipt, notes });
}

/** Create a Razorpay Subscription for recurring billing */
export async function createRazorpaySubscription(params: {
    planId: string;
    startAt: number; // unix timestamp (Day 8)
    tenantId: string;
    planSlug: string;
}): Promise<any> {
    const rp = getRazorpay();
    if (!rp) throw new Error('Razorpay not configured');

    const expireBy = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60; // 1 year

    return await (rp.subscriptions as any).create({
        plan_id: params.planId,
        total_count: 120,
        quantity: 1,
        start_at: params.startAt,
        expire_by: expireBy,
        customer_notify: 0,
        addons: [],
        notes: {
            tenantId: params.tenantId,
            planSlug: params.planSlug,
        },
    });
}

/** Cancel a Razorpay Subscription */
export async function cancelRazorpaySubscription(subscriptionId: string): Promise<any> {
    const rp = getRazorpay();
    if (!rp) throw new Error('Razorpay not configured');
    return await (rp.subscriptions as any).cancel(subscriptionId, { cancel_at_cycle_end: 0 });
}

/** Refund a Razorpay payment */
export async function refundRazorpayPayment(paymentId: string, amountInPaise: number = 100): Promise<any> {
    const rp = getRazorpay();
    if (!rp) throw new Error('Razorpay not configured');
    return await (rp.payments as any).refund(paymentId, { amount: amountInPaise });
}

/** Create Razorpay Plan (called from Super Admin panel) */
export async function createRazorpayPlan(params: {
    name: string;
    amount: number; // in paise
    period: 'monthly' | 'yearly';
    description?: string;
}): Promise<any> {
    const rp = getRazorpay();
    if (!rp) throw new Error('Razorpay not configured');

    return await (rp.plans as any).create({
        period: params.period === 'yearly' ? 'yearly' : 'monthly',
        interval: 1,
        item: {
            name: params.name,
            amount: params.amount,
            currency: 'INR',
            description: params.description || params.name,
        },
    });
}

/** Verify Razorpay webhook signature using WEBHOOK SECRET */
export function verifyWebhookSignature(body: string, signature: string): boolean {
    const secret = env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_KEY_SECRET;
    if (!secret) return false;
    const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(body)
        .digest('hex');
    return expectedSignature === signature;
}

/** Verify Razorpay checkout payment signature */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
    if (!env.RAZORPAY_KEY_SECRET) return false;
    const body = `${orderId}|${paymentId}`;
    const expectedSignature = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(body)
        .digest('hex');
    return expectedSignature === signature;
}
