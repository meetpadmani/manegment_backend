import { Request, Response, NextFunction } from 'express';

type Role = 'tenant_admin' | 'tenant_manager' | 'tenant_staff';

export const authorize = (...allowedRoles: Role[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required',
                data: null,
                errors: ['User not authenticated'],
            });
            return;
        }

        // ✅ Super Admins bypass all role restrictions
        if (req.user.superAdmin === true) {
            return next();
        }

        if (!allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                success: false,
                message: 'Insufficient permissions',
                data: null,
                errors: [`Role '${req.user.role}' is not authorized for this action`],
            });
            return;
        }

        next();
    };
};
