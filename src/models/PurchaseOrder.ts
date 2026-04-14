import mongoose, { Schema, Document } from 'mongoose';

export interface IPurchaseOrderItem {
    productId: mongoose.Types.ObjectId;
    productName: string;
    quantity: number;
    unitPrice: number; // paise
    total: number; // paise
}

export interface IPurchaseOrder extends Document {
    poNumber: string;
    supplierId: mongoose.Types.ObjectId;
    items: IPurchaseOrderItem[];
    status: 'Draft' | 'Sent' | 'Received' | 'Cancelled';
    totalAmount: number; // paise
    receivedDate: Date | null;
    notes: string;
    createdBy: mongoose.Types.ObjectId;
    tenantId: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const purchaseOrderItemSchema = new Schema<IPurchaseOrderItem>(
    {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        productName: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        total: { type: Number, required: true, min: 0 },
    },
    { _id: false }
);

const purchaseOrderSchema = new Schema<IPurchaseOrder>(
    {
        poNumber: { type: String, required: true },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
        items: { type: [purchaseOrderItemSchema], required: true },
        status: { type: String, enum: ['Draft', 'Sent', 'Received', 'Cancelled'], default: 'Draft' },
        totalAmount: { type: Number, required: true, min: 0 },
        receivedDate: { type: Date, default: null },
        notes: { type: String, default: '' },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
);

purchaseOrderSchema.index({ poNumber: 1, tenantId: 1 }, { unique: true });
purchaseOrderSchema.index({ supplierId: 1, tenantId: 1, createdAt: -1 });

export const PurchaseOrder = mongoose.model<IPurchaseOrder>('PurchaseOrder', purchaseOrderSchema);
