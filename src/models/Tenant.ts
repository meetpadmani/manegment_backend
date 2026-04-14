import mongoose, { Schema, Document } from 'mongoose';

export interface ITenant extends Document {
    businessName: string;
    ownerName: string;
    email: string;
    phone: string;
    gstin?: string;
    address?: {
        street?: string;
        city?: string;
        state?: string;
        zip?: string;
        country?: string;
    };
    planId: mongoose.Types.ObjectId;
    planSlug: string;
    subscriptionStatus: 'trial' | 'active' | 'past_due' | 'cancelled' | 'suspended' | 'expired';
    trialStartedAt?: Date;
    trialEndsAt?: Date;
    currentPeriodStart?: Date;
    currentPeriodEnd?: Date;
    razorpayCustomerId?: string;
    razorpaySubscriptionId?: string;
    paymentMethodSaved: boolean;
    authChargePaymentId?: string;
    authChargeRefunded: boolean;
    lastPaymentAt?: Date;
    lastPaymentAmount?: number;
    accessUntil?: Date;
    cancellationDate?: Date;
    isActive: boolean;
    isSuspended: boolean;
    suspendedReason?: string;
    companySettings: {
        logo?: string;
        bankDetails?: {
            accountName?: string;
            accountNumber?: string;
            ifsc?: string;
            bankName?: string;
        };
        upiId?: string;
        terms?: string;
        signature?: string;
    };
    usageThisMonth: {
        orders: number;
    };
    createdAt: Date;
    updatedAt: Date;
}

const tenantSchema = new Schema<ITenant>(
    {
        businessName: { type: String, required: true },
        ownerName: { type: String, required: true },
        email: { type: String, required: true, unique: true, lowercase: true },
        phone: { type: String, required: true },
        gstin: { type: String },
        address: {
            street: { type: String },
            city: { type: String },
            state: { type: String },
            zip: { type: String },
            country: { type: String },
        },
        planId: { type: Schema.Types.ObjectId, ref: 'Plan', required: true },
        planSlug: { type: String, required: true },
        subscriptionStatus: {
            type: String,
            enum: ['trial', 'active', 'past_due', 'cancelled', 'suspended', 'expired'],
            default: 'trial',
        },
        trialStartedAt: { type: Date },
        trialEndsAt: { type: Date },
        currentPeriodStart: { type: Date },
        currentPeriodEnd: { type: Date },
        razorpayCustomerId: { type: String },
        razorpaySubscriptionId: { type: String },
        paymentMethodSaved: { type: Boolean, default: false },
        authChargePaymentId: { type: String },
        authChargeRefunded: { type: Boolean, default: false },
        lastPaymentAt: { type: Date },
        lastPaymentAmount: { type: Number },
        accessUntil: { type: Date },
        cancellationDate: { type: Date },
        isActive: { type: Boolean, default: true },
        isSuspended: { type: Boolean, default: false },
        suspendedReason: { type: String },
        companySettings: {
            logo: { type: String },
            bankDetails: {
                accountName: { type: String },
                accountNumber: { type: String },
                ifsc: { type: String },
                bankName: { type: String },
            },
            upiId: { type: String },
            terms: { type: String },
            signature: { type: String },
        },
        usageThisMonth: {
            orders: { type: Number, default: 0 },
        },
    },
    { timestamps: true }
);

export const Tenant = mongoose.model<ITenant>('Tenant', tenantSchema);
