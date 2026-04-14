import mongoose, { Schema, Document } from 'mongoose';

export interface INotification extends Document {
    userId: mongoose.Types.ObjectId | null; // null = broadcast to all
    type: 'low_stock' | 'overdue_payment' | 'new_order' | 'payment_received' | 'shipment' | 'general' | 'alert' | 'subscription';
    title: string;
    message: string;
    isRead: boolean;
    data: Record<string, any>;
    tenantId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        type: {
            type: String,
            enum: ['low_stock', 'overdue_payment', 'new_order', 'payment_received', 'shipment', 'general', 'alert', 'subscription'],
            required: true,
        },
        title: { type: String, required: true },
        message: { type: String, required: true },
        isRead: { type: Boolean, default: false },
        data: { type: Schema.Types.Mixed, default: {} },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    },
    { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, tenantId: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
