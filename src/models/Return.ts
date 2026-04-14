import mongoose, { Schema, Document } from 'mongoose';

export interface IReturnItem {
    productId: mongoose.Types.ObjectId;
    name: string;
    quantity: number;
    unitPrice: number; // paise
    total: number; // paise
}

export interface IReturn extends Document {
    orderId: mongoose.Types.ObjectId;
    customerId: mongoose.Types.ObjectId;
    returnNumber: string;
    creditNoteNumber: string;
    items: IReturnItem[];
    reason: string;
    refundAmount: number; // paise
    refundMethod: 'Cash' | 'UPI' | 'BankTransfer' | 'CreditNote';
    status: 'Pending' | 'Approved' | 'Completed' | 'Rejected';
    date: Date;
    processedBy: mongoose.Types.ObjectId;
    tenantId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const returnItemSchema = new Schema<IReturnItem>(
    {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        total: { type: Number, required: true, min: 0 },
    },
    { _id: false }
);

const returnSchema = new Schema<IReturn>(
    {
        orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
        customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
        returnNumber: { type: String, required: true },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        creditNoteNumber: { type: String, default: '' },
        items: { type: [returnItemSchema], required: true },
        reason: { type: String, required: true },
        refundAmount: { type: Number, required: true, min: 0 },
        refundMethod: { type: String, enum: ['Cash', 'UPI', 'BankTransfer', 'CreditNote'], default: 'CreditNote' },
        status: { type: String, enum: ['Pending', 'Approved', 'Completed', 'Rejected'], default: 'Pending' },
        date: { type: Date, required: true },
        processedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
);

returnSchema.index({ returnNumber: 1, tenantId: 1 }, { unique: true });
returnSchema.index({ orderId: 1, tenantId: 1 });
returnSchema.index({ customerId: 1, tenantId: 1 });

export const Return = mongoose.model<IReturn>('Return', returnSchema);
