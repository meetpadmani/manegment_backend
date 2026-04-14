import { Request, Response, NextFunction } from 'express';
import { AuditLog } from '../models/AuditLog';

interface AuditOptions {
    action: string;
    resource: string;
    getResourceId?: (req: Request) => string;
    getDetail?: (req: Request, res: Response) => string;
}

export const audit = (options: AuditOptions) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        // Store original json method
        const originalJson = res.json.bind(res);

        res.json = function (body: any) {
            // Log only successful operations
            if (res.statusCode >= 200 && res.statusCode < 300 && req.user) {
                const logEntry = {
                    userId: req.user.userId,
                    action: options.action,
                    resource: options.resource,
                    resourceId: options.getResourceId ? options.getResourceId(req) : req.params.id || body?.data?._id || '',
                    detail: options.getDetail ? options.getDetail(req, res) : `${options.action} ${options.resource}`,
                    ipAddress: req.ip || req.socket.remoteAddress || '',
                };

                // Fire and forget - don't block the response
                AuditLog.create(logEntry).catch((err) => {
                    console.error('Audit log error:', err);
                });
            }

            return originalJson(body);
        } as any;

        next();
    };
};
