import mongoose, { Schema, Document } from 'mongoose';

export interface IBundleItem {
    productId: mongoose.Types.ObjectId;
    quantity: number;
}

export interface IProduct extends Document {
    name: string;
    sku: string;
    hsnCode: string;
    category: string;
    costPrice: number; // in paise
    sellingPrice: number; // in paise
    gstPercent: number;
    unit: string;
    barcode: string;
    reorderPoint: number;
    currentStock: number;
    supplierId: mongoose.Types.ObjectId | null;
    isBundle: boolean;
    bundleItems: IBundleItem[];
    tenantId: mongoose.Types.ObjectId;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const bundleItemSchema = new Schema<IBundleItem>(
    {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, required: true, min: 1 },
    },
    { _id: false }
);

const productSchema = new Schema<IProduct>(
    {
        name: { type: String, required: true, trim: true },
        sku: { type: String, required: true, trim: true },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        hsnCode: { type: String, default: '', trim: true },
        category: { type: String, default: 'General', trim: true },
        costPrice: { type: Number, required: true, min: 0 },
        sellingPrice: { type: Number, required: true, min: 0 },
        gstPercent: { type: Number, required: true, enum: [0, 5, 12, 18, 28], default: 18 },
        unit: { type: String, default: 'PCS', trim: true },
        barcode: { type: String, default: '', trim: true },
        reorderPoint: { type: Number, default: 10 },
        currentStock: { type: Number, default: 0 },
        supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
        isBundle: { type: Boolean, default: false },
        bundleItems: { type: [bundleItemSchema], default: [] },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

productSchema.index({ category: 1 });
productSchema.index({ barcode: 1, tenantId: 1 }, { unique: false }); // Barcode can be duplicated? User didn't specify.
productSchema.index({ sku: 1, tenantId: 1 }, { unique: true });
productSchema.index({ name: 'text', sku: 'text', barcode: 'text' });

export const Product = mongoose.model<IProduct>('Product', productSchema);
