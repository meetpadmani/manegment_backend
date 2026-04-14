import { Request, Response, NextFunction } from 'express';

export class AppError extends Error {
    statusCode: number;
    isOperational: boolean;

    constructor(message: string, statusCode: number) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

export const errorHandler = (
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
): void => {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
            data: null,
            errors: [err.message],
        });
        return;
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        res.status(400).json({
            success: false,
            message: err.message, // Expose the real error message for debugging
            data: null,
            errors: [err.message],
        });
        return;
    }

    // Mongoose duplicate key error
    if ((err as any).code === 11000) {
        res.status(409).json({
            success: false,
            message: 'Duplicate entry',
            data: null,
            errors: ['A record with this value already exists'],
        });
        return;
    }

    // Mongoose cast error (invalid ObjectId)
    if (err.name === 'CastError') {
        res.status(400).json({
            success: false,
            message: 'Invalid ID format',
            data: null,
            errors: ['The provided ID is not valid'],
        });
        return;
    }

    console.error('Unhandled error:', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        data: null,
        errors: process.env.NODE_ENV === 'development' ? [err.message] : ['Something went wrong'],
    });
};
