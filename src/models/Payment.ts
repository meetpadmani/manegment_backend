import mongoose, { Schema, Document } from 'mongoose';

export interface IPayment extends Document {
    orderId: mongoose.Types.ObjectId;
    customerId: mongoose.Types.ObjectId;
    amount: number; // paise
    method: 'Cash' | 'UPI' | 'Razorpay' | 'BankTransfer';
    referenceNumber: string;
    razorpayPaymentId: string;
    razorpayOrderId: string;
    date: Date;
    notes: string;
    createdBy: mongoose.Types.ObjectId;
    tenantId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
    {
        orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
        customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
        amount: { type: Number, required: true, min: 1 },
        method: { type: String, enum: ['Cash', 'UPI', 'Razorpay', 'BankTransfer'], required: true },
        referenceNumber: { type: String, default: '' },
        razorpayPaymentId: { type: String, default: '' },
        razorpayOrderId: { type: String, default: '' },
        date: { type: Date, required: true },
        notes: { type: String, default: '' },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
);

paymentSchema.index({ orderId: 1, tenantId: 1 });
paymentSchema.index({ customerId: 1, tenantId: 1, date: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
