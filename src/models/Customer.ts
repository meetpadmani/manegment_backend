import mongoose, { Schema, Document } from 'mongoose';

export interface ICustomer extends Document {
    name: string;
    phone: string;
    email: string;
    gstin: string;
    businessName: string;
    billingAddress: {
        line1: string;
        line2: string;
        city: string;
        state: string;
        pincode: string;
    };
    shippingAddress: {
        line1: string;
        line2: string;
        city: string;
        state: string;
        pincode: string;
    };
    type: 'B2B' | 'B2C';
    creditLimit: number; // paise
    outstandingBalance: number; // paise
    stateCode: string;
    tenantId: mongoose.Types.ObjectId;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const addressSchema = {
    line1: { type: String, default: '' },
    line2: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
};

const customerSchema = new Schema<ICustomer>(
    {
        name: { type: String, required: true, trim: true },
        phone: { type: String, required: true, trim: true },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        email: { type: String, default: '', trim: true },
        gstin: { type: String, default: '', trim: true },
        businessName: { type: String, default: '', trim: true },
        billingAddress: { type: addressSchema, default: () => ({}) },
        shippingAddress: { type: addressSchema, default: () => ({}) },
        type: { type: String, enum: ['B2B', 'B2C'], default: 'B2C' },
        creditLimit: { type: Number, default: 0 },
        outstandingBalance: { type: Number, default: 0 },
        stateCode: { type: String, default: '' },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

customerSchema.index({ name: 'text', phone: 'text', businessName: 'text' });
customerSchema.index({ gstin: 1, tenantId: 1 });


export const Customer = mongoose.model<ICustomer>('Customer', customerSchema);
