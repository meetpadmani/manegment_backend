import mongoose, { Schema, Document } from 'mongoose';

export interface ICustomerLedger extends Document {
    customerId: mongoose.Types.ObjectId;
    type: 'INVOICE' | 'PAYMENT' | 'CREDIT_NOTE' | 'DEBIT_NOTE';
    referenceId: mongoose.Types.ObjectId;
    referenceNumber: string;
    amount: number; // paise — positive for debit, negative for credit
    runningBalance: number; // paise
    date: Date;
    description: string;
    tenantId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const customerLedgerSchema = new Schema<ICustomerLedger>(
    {
        customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
        type: { type: String, enum: ['INVOICE', 'PAYMENT', 'CREDIT_NOTE', 'DEBIT_NOTE'], required: true },
        referenceId: { type: Schema.Types.ObjectId, required: true },
        referenceNumber: { type: String, default: '' },
        amount: { type: Number, required: true },
        runningBalance: { type: Number, required: true },
        date: { type: Date, required: true },
        description: { type: String, default: '' },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    },
    { timestamps: true }
);

customerLedgerSchema.index({ customerId: 1, tenantId: 1, date: -1 });

export const CustomerLedger = mongoose.model<ICustomerLedger>('CustomerLedger', customerLedgerSchema);
