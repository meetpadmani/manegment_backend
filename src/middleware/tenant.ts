import { Request, Response, NextFunction } from 'express';
import { Tenant } from '../models/Tenant';
import { Plan } from '../models/Plan';
import { tenantContext } from '../config/context';

export interface TenantContext {
    id: string;
    plan: any;
    status: string;
}

declare global {
    namespace Express {
        interface Request {
            tenant?: TenantContext;
        }
    }
}

export const tenantMiddleware = async (req: Request, res: Response, next: NextFunction) => {
    const tenantId = req.user?.tenantId || (req.headers['x-tenant-id'] as string);
    const superAdmin = req.user?.superAdmin === true;

    // Run within AsyncLocalStorage context for Mongoose plugin isolation
    return tenantContext.run({ tenantId, superAdmin }, async () => {
        // Super Admin doesn't need a specific tenant context for general platform actions (e.g. viewing all tenants)
        // BUT they can pass 'x-tenant-id' to impersonate or look at a specific tenant's data
        if (superAdmin && !req.headers['x-tenant-id']) {
            return next();
        }

        if (!tenantId) {
            return res.status(403).json({
                success: false,
                message: 'Tenant context missing',
                data: null,
                errors: ['No tenant ID associated with this request']
            });
        }

        try {
            const tenant = await Tenant.findById(tenantId).populate('planId');
            if (!tenant) {
                return res.status(404).json({
                    success: false,
                    message: 'Tenant not found',
                    data: null,
                    errors: ['The requested tenant does not exist']
                });
            }

            if (!tenant.isActive) {
                return res.status(403).json({
                    success: false,
                    message: 'Account suspended',
                    data: null,
                    errors: [tenant.suspendedReason || 'Your account has been suspended. Please contact support.']
                });
            }

            req.tenant = {
                id: tenant._id.toString(),
                plan: tenant.planId,
                status: tenant.subscriptionStatus
            };

            next();
        } catch (error) {
            next(error);
        }
    });
};
