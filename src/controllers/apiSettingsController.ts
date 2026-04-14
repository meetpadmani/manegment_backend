import { Request, Response } from 'express';
import { ApiSettings } from '../models/ApiSettings';
import { AppError } from '../middleware/error';
import { verifyEmailConfig } from '../services/emailService';

// ── Helper: mask a secret (show only last 4 chars) ─────────────────────────
function maskSecret(val?: string): string {
    if (!val || val.length < 6) return val || '';
    return '••••••••' + val.slice(-4);
}

/**
 * GET /api/api-settings
 * Returns settings with secrets masked (for display)
 */
export const getApiSettings = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.tenant?.id;
    if (!tenantId) throw new AppError('Tenant context required', 403);

    let settings = await ApiSettings.findOne({ tenantId });
    if (!settings) {
        settings = await ApiSettings.create({ tenantId });
    }

    const masked = {
        _id: settings._id,
        // Razorpay
        razorpayKeyId: settings.razorpayKeyId,
        razorpayKeySecret: maskSecret(settings.razorpayKeySecret),
        // WhatsApp
        evolutionApiUrl: settings.evolutionApiUrl,
        evolutionApiKey: maskSecret(settings.evolutionApiKey),
        evolutionInstanceName: settings.evolutionInstanceName,
        // SMS
        fast2smsApiKey: maskSecret(settings.fast2smsApiKey),
        // Shiprocket
        shiprocketEmail: settings.shiprocketEmail,
        shiprocketPassword: maskSecret(settings.shiprocketPassword),
        // GSTIN
        gstinApiKey: maskSecret(settings.gstinApiKey),
        // Gmail (simple)
        gmailUser: settings.gmailUser,
        gmailAppPassword: maskSecret(settings.gmailAppPassword),
        // SMTP advanced
        smtpHost: settings.smtpHost,
        smtpPort: settings.smtpPort,
        smtpUser: settings.smtpUser,
        smtpPass: maskSecret(settings.smtpPass),
        emailFrom: settings.emailFrom,
        // Google Sheets
        googleSheetsSpreadsheetId: settings.googleSheetsSpreadsheetId,
        googleServiceAccountJson: settings.googleServiceAccountJson ? '[configured]' : '',
        // Status flags for frontend
        _emailMode: settings.gmailUser && settings.gmailAppPassword
            ? 'gmail'
            : settings.smtpHost && settings.smtpUser
                ? 'smtp'
                : 'none',
    };

    res.json({ success: true, message: 'API settings fetched', data: { settings: masked }, errors: null });
};

/**
 * PUT /api/api-settings
 */
export const updateApiSettings = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.tenant?.id;
    if (!tenantId) throw new AppError('Tenant context required', 403);

    let settings = await ApiSettings.findOne({ tenantId });
    if (!settings) {
        settings = await ApiSettings.create({ tenantId });
    }

    const body = req.body;
    const shouldUpdate = (val: any) => val !== undefined && !String(val).startsWith('••••');

    if (shouldUpdate(body.razorpayKeyId)) settings.razorpayKeyId = body.razorpayKeyId;
    if (shouldUpdate(body.razorpayKeySecret)) settings.razorpayKeySecret = body.razorpayKeySecret;
    if (shouldUpdate(body.evolutionApiUrl)) settings.evolutionApiUrl = body.evolutionApiUrl;
    if (shouldUpdate(body.evolutionApiKey)) settings.evolutionApiKey = body.evolutionApiKey;
    if (shouldUpdate(body.evolutionInstanceName)) settings.evolutionInstanceName = body.evolutionInstanceName;
    if (shouldUpdate(body.fast2smsApiKey)) settings.fast2smsApiKey = body.fast2smsApiKey;
    if (shouldUpdate(body.shiprocketEmail)) settings.shiprocketEmail = body.shiprocketEmail;
    if (shouldUpdate(body.shiprocketPassword)) settings.shiprocketPassword = body.shiprocketPassword;
    if (shouldUpdate(body.gstinApiKey)) settings.gstinApiKey = body.gstinApiKey;
    // Gmail
    if (shouldUpdate(body.gmailUser)) settings.gmailUser = body.gmailUser;
    if (shouldUpdate(body.gmailAppPassword)) settings.gmailAppPassword = body.gmailAppPassword;
    // SMTP advanced
    if (shouldUpdate(body.smtpHost)) settings.smtpHost = body.smtpHost;
    if (shouldUpdate(body.smtpPort)) settings.smtpPort = Number(body.smtpPort) || 587;
    if (shouldUpdate(body.smtpUser)) settings.smtpUser = body.smtpUser;
    if (shouldUpdate(body.smtpPass)) settings.smtpPass = body.smtpPass;
    if (shouldUpdate(body.emailFrom)) settings.emailFrom = body.emailFrom;
    if (shouldUpdate(body.googleSheetsSpreadsheetId)) settings.googleSheetsSpreadsheetId = body.googleSheetsSpreadsheetId;
    if (shouldUpdate(body.googleServiceAccountJson)) settings.googleServiceAccountJson = body.googleServiceAccountJson;

    await settings.save();

    res.json({ success: true, message: 'API settings updated successfully', data: null, errors: null });
};

/**
 * POST /api/api-settings/test-email
 * Sends a test email to verify configuration
 */
export const testEmailConfig = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.tenant?.id;
    if (!tenantId) throw new AppError('Tenant context required', 403);

    const testTo = req.body?.testTo || req.user?.email;
    if (!testTo) throw new AppError('Please provide a testTo email address', 400);

    const result = await verifyEmailConfig(tenantId, testTo);

    if (result.ok) {
        res.json({ success: true, message: `Test email sent to ${testTo}`, data: null, errors: null });
    } else {
        res.status(400).json({ success: false, message: result.error || 'Failed to send test email', data: null, errors: [result.error] });
    }
};

// Re-export type for services
import type { IApiSettings } from '../models/ApiSettings';
export type { IApiSettings };
