import mongoose, { Schema, Document } from 'mongoose';

export interface ISupplier extends Document {
    name: string;
    phone: string;
    email: string;
    gstin: string;
    address: string;
    contactPerson: string;
    tenantId: mongoose.Types.ObjectId;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const supplierSchema = new Schema<ISupplier>(
    {
        name: { type: String, required: true, trim: true },
        phone: { type: String, default: '', trim: true },
        email: { type: String, default: '', trim: true },
        gstin: { type: String, default: '', trim: true },
        address: { type: String, default: '', trim: true },
        contactPerson: { type: String, default: '', trim: true },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

supplierSchema.index({ name: 1, tenantId: 1 }, { unique: true });
supplierSchema.index({ name: 'text', phone: 'text' });

export const Supplier = mongoose.model<ISupplier>('Supplier', supplierSchema);
