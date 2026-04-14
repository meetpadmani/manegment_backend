import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

interface ValidateOptions {
    body?: ZodSchema;
    params?: ZodSchema;
    query?: ZodSchema;
}

export const validate = (schemas: ValidateOptions) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        const errors: string[] = [];

        try {
            if (schemas.body) {
                req.body = schemas.body.parse(req.body);
            }
            if (schemas.params) {
                req.params = schemas.params.parse(req.params) as any;
            }
            if (schemas.query) {
                req.query = schemas.query.parse(req.query) as any;
            }
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const formattedErrors = error.errors.map(
                    (e) => `${e.path.join('.')}: ${e.message}`
                );
                res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    data: null,
                    errors: formattedErrors,
                });
            } else {
                next(error);
            }
        }
    };
};
