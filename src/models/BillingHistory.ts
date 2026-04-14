import mongoose, { Schema, Document } from 'mongoose';

export interface IBillingHistory extends Document {
    tenantId: mongoose.Types.ObjectId;
    razorpayPaymentId: string;
    razorpaySubscriptionId?: string;
    razorpayOrderId?: string;
    amount: number;       // in paise
    currency: string;
    status: 'captured' | 'failed' | 'refunded' | 'pending';
    type: 'auth_charge' | 'subscription' | 'refund';
    planName: string;
    billingPeriodStart?: Date;
    billingPeriodEnd?: Date;
    invoiceUrl?: string;
    paidAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const billingHistorySchema = new Schema<IBillingHistory>(
    {
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        razorpayPaymentId: { type: String, required: true },
        razorpaySubscriptionId: { type: String },
        razorpayOrderId: { type: String },
        amount: { type: Number, required: true },
        currency: { type: String, default: 'INR' },
        status: {
            type: String,
            enum: ['captured', 'failed', 'refunded', 'pending'],
            required: true,
        },
        type: {
            type: String,
            enum: ['auth_charge', 'subscription', 'refund'],
            default: 'subscription',
        },
        planName: { type: String, required: true },
        billingPeriodStart: { type: Date },
        billingPeriodEnd: { type: Date },
        invoiceUrl: { type: String },
        paidAt: { type: Date },
    },
    { timestamps: true }
);

export const BillingHistory = mongoose.model<IBillingHistory>('BillingHistory', billingHistorySchema);
