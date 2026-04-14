import mongoose, { Schema, Document } from 'mongoose';

export interface IStockEntry extends Document {
    productId: mongoose.Types.ObjectId;
    type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    batchNumber: string;
    expiryDate: Date | null;
    reason: string;
    referenceType: 'PurchaseOrder' | 'Order' | 'Return' | 'Manual' | '';
    referenceId: mongoose.Types.ObjectId | null;
    warehouse: string;
    tenantId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const stockEntrySchema = new Schema<IStockEntry>(
    {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        type: { type: String, enum: ['IN', 'OUT', 'ADJUSTMENT'], required: true },
        quantity: { type: Number, required: true },
        batchNumber: { type: String, default: '' },
        expiryDate: { type: Date, default: null },
        reason: { type: String, default: '' },
        referenceType: { type: String, enum: ['PurchaseOrder', 'Order', 'Return', 'Manual', ''], default: '' },
        referenceId: { type: Schema.Types.ObjectId, default: null },
        warehouse: { type: String, default: 'Main' },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
);

stockEntrySchema.index({ productId: 1, tenantId: 1, createdAt: -1 });

export const StockEntry = mongoose.model<IStockEntry>('StockEntry', stockEntrySchema);
