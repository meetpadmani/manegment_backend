import { Request, Response, NextFunction } from 'express';

export const featureGate = (featureKey: string) => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (req.user?.superAdmin) return next();

        const planFeatures = req.tenant?.plan?.features;
        if (!planFeatures || !planFeatures[featureKey]) {
            return res.status(403).json({
                success: false,
                message: 'Feature locked',
                data: null,
                errors: [`The feature '${featureKey}' is not available on your current plan. Please upgrade to access.`]
            });
        }

        next();
    };
};

export const limitCheck = (limitKey: string, currentCountGetter: (tenantId: string) => Promise<number>) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        if (req.user?.superAdmin) return next();

        const tenantId = req.tenant?.id;
        if (!tenantId) return next();

        const limit = req.tenant?.plan?.limits?.[limitKey];
        if (limit === undefined) return next();

        const currentCount = await currentCountGetter(tenantId);
        if (currentCount >= limit) {
            return res.status(403).json({
                success: false,
                message: 'Limit reached',
                data: null,
                errors: [`You have reached the maximum limit of ${limit} for '${limitKey}'. Please upgrade your plan.`]
            });
        }

        next();
    };
};
