import mongoose, { Schema, Document } from 'mongoose';

export interface IOrderItem {
    productId: mongoose.Types.ObjectId;
    name: string;
    sku: string;
    hsnCode: string;
    quantity: number;
    unitPrice: number; // paise
    discount: number; // paise
    taxableAmount: number; // paise
    gstPercent: number;
    cgst: number; // paise
    sgst: number; // paise
    igst: number; // paise
    total: number; // paise
}

export interface IOrder extends Document {
    orderNumber: string;
    invoiceNumber: string;
    customerId: mongoose.Types.ObjectId;
    items: IOrderItem[];
    subtotal: number; // paise
    discountTotal: number; // paise
    taxableAmount: number; // paise
    cgstTotal: number; // paise
    sgstTotal: number; // paise
    igstTotal: number; // paise
    totalAmount: number; // paise
    paidAmount: number; // paise
    balanceDue: number; // paise
    status: 'Draft' | 'Confirmed' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled';
    type: 'Draft' | 'Proforma' | 'Invoice';
    paymentStatus: 'Unpaid' | 'Partial' | 'Paid';
    isInterstate: boolean;
    isRecurring: boolean;
    recurringSchedule: {
        frequency: 'daily' | 'weekly' | 'monthly' | null;
        nextDate: Date | null;
        endDate: Date | null;
    };
    notes: string;
    shippingDetails: {
        shipmentId: string;
        awbNumber: string;
        courierName: string;
        trackingUrl: string;
    };
    tenantId: mongoose.Types.ObjectId;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
    {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        name: { type: String, required: true },
        sku: { type: String, default: '' },
        hsnCode: { type: String, default: '' },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        discount: { type: Number, default: 0, min: 0 },
        taxableAmount: { type: Number, required: true, min: 0 },
        gstPercent: { type: Number, required: true },
        cgst: { type: Number, default: 0, min: 0 },
        sgst: { type: Number, default: 0, min: 0 },
        igst: { type: Number, default: 0, min: 0 },
        total: { type: Number, required: true, min: 0 },
    },
    { _id: false }
);

const orderSchema = new Schema<IOrder>(
    {
        orderNumber: { type: String, required: true },
        invoiceNumber: { type: String, default: '' },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
        items: { type: [orderItemSchema], required: true },
        subtotal: { type: Number, required: true },
        discountTotal: { type: Number, default: 0 },
        taxableAmount: { type: Number, required: true },
        cgstTotal: { type: Number, default: 0 },
        sgstTotal: { type: Number, default: 0 },
        igstTotal: { type: Number, default: 0 },
        totalAmount: { type: Number, required: true },
        paidAmount: { type: Number, default: 0 },
        balanceDue: { type: Number, required: true },
        status: {
            type: String,
            enum: ['Draft', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'],
            default: 'Draft',
        },
        type: { type: String, enum: ['Draft', 'Proforma', 'Invoice'], default: 'Draft' },
        paymentStatus: { type: String, enum: ['Unpaid', 'Partial', 'Paid'], default: 'Unpaid' },
        isInterstate: { type: Boolean, default: false },
        isRecurring: { type: Boolean, default: false },
        recurringSchedule: {
            frequency: { type: String, enum: ['daily', 'weekly', 'monthly', null], default: null },
            nextDate: { type: Date, default: null },
            endDate: { type: Date, default: null },
        },
        notes: { type: String, default: '' },
        shippingDetails: {
            shipmentId: { type: String, default: '' },
            awbNumber: { type: String, default: '' },
            courierName: { type: String, default: '' },
            trackingUrl: { type: String, default: '' },
        },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
);

orderSchema.index({ orderNumber: 1, tenantId: 1 }, { unique: true });
orderSchema.index({ invoiceNumber: 1, tenantId: 1 });
orderSchema.index({ customerId: 1, tenantId: 1, createdAt: -1 });
orderSchema.index({ status: 1, tenantId: 1 });
orderSchema.index({ paymentStatus: 1, tenantId: 1 });
orderSchema.index({ createdAt: -1 });


export const Order = mongoose.model<IOrder>('Order', orderSchema);
