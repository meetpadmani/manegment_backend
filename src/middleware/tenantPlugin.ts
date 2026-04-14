import { Schema } from 'mongoose';
import { getTenantId, isSuperAdmin } from '../config/context';

export const tenantPlugin = (schema: Schema) => {
    // Add tenantId field if not present (safeguard)
    if (!schema.path('tenantId')) {
        schema.add({
            tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', index: true }
        });
    }

    const applyTenantFilter = function (this: any) {
        if (isSuperAdmin()) return;

        const tid = getTenantId();
        if (tid) {
            this.where({ tenantId: tid });
        }
    };

    schema.pre('find', applyTenantFilter);
    schema.pre('findOne', applyTenantFilter);
    schema.pre('findOneAndUpdate', applyTenantFilter);
    schema.pre('countDocuments', applyTenantFilter);
    schema.pre('aggregate', function (this: any) {
        if (isSuperAdmin()) return;

        const tid = getTenantId();
        if (tid) {
            this.pipeline().unshift({ $match: { tenantId: tid } });
        }
    });

    // Automatically set tenantId on save
    schema.pre('save', function (next) {
        const tid = getTenantId();
        
        // If user has a tenant scope (even SuperAdmin testing), inject it for schemas requiring tenantId
        if (tid && !this.tenantId) {
            this.tenantId = tid;
        }
        next();
    });
};
