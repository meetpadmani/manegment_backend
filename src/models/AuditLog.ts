import mongoose, { Schema, Document } from 'mongoose';

export interface IAuditLog extends Document {
    userId: mongoose.Types.ObjectId;
    action: string;
    resource: string;
    resourceId: string;
    detail: string;
    ipAddress: string;
    tenantId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        action: { type: String, required: true },
        resource: { type: String, required: true },
        resourceId: { type: String, default: '' },
        detail: { type: String, default: '' },
        ipAddress: { type: String, default: '' },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    },
    { timestamps: true }
);

auditLogSchema.index({ userId: 1, tenantId: 1, createdAt: -1 });
auditLogSchema.index({ resource: 1, tenantId: 1, createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
