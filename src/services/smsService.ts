import axios from 'axios';
import { env } from '../config/env';
import { ApiSettings } from '../models/ApiSettings';

/**
 * Get SMS API key — DB first (tenant-specific), then .env fallback
 */
async function getSmsApiKey(tenantId?: string): Promise<string> {
    if (tenantId) {
        const s = await ApiSettings.findOne({ tenantId });
        if (s?.fast2smsApiKey) return s.fast2smsApiKey;
    }
    return env.FAST2SMS_API_KEY;
}

/**
 * Send SMS via Fast2SMS API
 */
export async function sendSms(
    phone: string,
    message: string,
    tenantId?: string
): Promise<boolean> {
    const apiKey = await getSmsApiKey(tenantId);
    if (!apiKey) {
        console.warn('Fast2SMS API key not configured, skipping SMS');
        return false;
    }

    try {
        const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '');
        await axios.post(
            'https://www.fast2sms.com/dev/bulkV2',
            { route: 'q', message, language: 'english', flash: 0, numbers: cleanPhone },
            { headers: { authorization: apiKey, 'Content-Type': 'application/json' }, timeout: 10000 }
        );
        return true;
    } catch (error) {
        console.error('SMS send error:', error);
        return false;
    }
}

export async function sendOrderConfirmationSms(phone: string, orderNumber: string, amount: string, tenantId?: string): Promise<boolean> {
    const message = `Your order ${orderNumber} has been confirmed. Total: ${amount}. Thank you for your business!`;
    return sendSms(phone, message, tenantId);
}

export async function sendPaymentReceivedSms(phone: string, amount: string, orderNumber: string, tenantId?: string): Promise<boolean> {
    const message = `Payment of ${amount} received for order ${orderNumber}. Thank you!`;
    return sendSms(phone, message, tenantId);
}

export async function sendDispatchSms(phone: string, orderNumber: string, trackingUrl: string, tenantId?: string): Promise<boolean> {
    const message = `Your order ${orderNumber} has been dispatched. Track: ${trackingUrl}`;
    return sendSms(phone, message, tenantId);
}
