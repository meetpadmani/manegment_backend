import axios from 'axios';
import { env } from '../config/env';
import { ApiSettings } from '../models/ApiSettings';

interface WhatsAppConfig { url: string; apiKey: string; instance: string; }

async function getWhatsAppConfig(tenantId?: string): Promise<WhatsAppConfig> {
    if (tenantId) {
        const s = await ApiSettings.findOne({ tenantId });
        if (s?.evolutionApiUrl && s?.evolutionApiKey) {
            return { url: s.evolutionApiUrl, apiKey: s.evolutionApiKey, instance: s.evolutionInstanceName || 'default' };
        }
    }
    return { url: env.EVOLUTION_API_URL, apiKey: env.EVOLUTION_API_KEY, instance: 'default' };
}

export async function sendWhatsAppMessage(phone: string, message: string, instanceName?: string, tenantId?: string): Promise<boolean> {
    const cfg = await getWhatsAppConfig(tenantId);
    if (!cfg.url || !cfg.apiKey) {
        console.warn('WhatsApp (Evolution API) not configured, skipping');
        return false;
    }
    const inst = instanceName || cfg.instance;
    try {
        await axios.post(
            `${cfg.url}/message/sendText/${inst}`,
            { number: formatPhoneNumber(phone), textMessage: { text: message } },
            { headers: { 'Content-Type': 'application/json', apikey: cfg.apiKey }, timeout: 15000 }
        );
        return true;
    } catch (error) {
        console.error('WhatsApp send error:', error);
        return false;
    }
}

export async function sendWhatsAppMedia(phone: string, mediaBase64: string, filename: string, caption: string, instanceName?: string, tenantId?: string): Promise<boolean> {
    const cfg = await getWhatsAppConfig(tenantId);
    if (!cfg.url || !cfg.apiKey) {
        console.warn('WhatsApp (Evolution API) not configured, skipping');
        return false;
    }
    const inst = instanceName || cfg.instance;
    try {
        await axios.post(
            `${cfg.url}/message/sendMedia/${inst}`,
            { number: formatPhoneNumber(phone), mediaMessage: { mediatype: 'document', media: mediaBase64, fileName: filename, caption } },
            { headers: { 'Content-Type': 'application/json', apikey: cfg.apiKey }, timeout: 30000 }
        );
        return true;
    } catch (error) {
        console.error('WhatsApp media send error:', error);
        return false;
    }
}

function formatPhoneNumber(phone: string): string {
    let cleaned = phone.replace(/\D/g, '');
    if (!cleaned.startsWith('91') && cleaned.length === 10) cleaned = '91' + cleaned;
    return cleaned;
}
