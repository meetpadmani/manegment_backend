import axios from 'axios';
import { env } from '../config/env';
import { ApiSettings } from '../models/ApiSettings';

interface GstinInfo {
    gstin: string;
    businessName: string;
    legalName: string;
    address: string;
    stateCode: string;
    state: string;
    status: string;
}

/**
 * Lookup GSTIN details from gstincheck.co.in API
 */
export async function lookupGstin(gstin: string, tenantId?: string): Promise<GstinInfo | null> {
    let apiKey = env.GSTIN_API_KEY;
    if (tenantId) {
        const s = await ApiSettings.findOne({ tenantId });
        if (s?.gstinApiKey) apiKey = s.gstinApiKey;
    }
    if (!apiKey) {
        console.warn('GSTIN API key not configured, skipping lookup');
        return null;
    }

    try {
        const response = await axios.get(
            `https://appapi.gstincheck.co.in/taxpayer/${gstin}`,
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': env.GSTIN_API_KEY,
                },
                timeout: 10000,
            }
        );

        if (response.data && response.data.flag) {
            const data = response.data.data;
            return {
                gstin: data.gstin || gstin,
                businessName: data.tradeNam || '',
                legalName: data.lgnm || '',
                address: formatAddress(data.pradr?.addr),
                stateCode: gstin.substring(0, 2),
                state: data.pradr?.addr?.stcd || '',
                status: data.sts || '',
            };
        }

        return null;
    } catch (error) {
        console.error('GSTIN lookup error:', error);
        return null;
    }
}

function formatAddress(addr: any): string {
    if (!addr) return '';
    const parts = [addr.bno, addr.flno, addr.bnm, addr.st, addr.loc, addr.dst, addr.stcd, addr.pncd].filter(Boolean);
    return parts.join(', ');
}

/**
 * Extract state code from GSTIN (first 2 digits)
 */
export function getStateCodeFromGstin(gstin: string): string {
    return gstin ? gstin.substring(0, 2) : '';
}

/**
 * Check if transaction is interstate by comparing state codes
 */
export function isInterstate(sellerStateCode: string, buyerStateCode: string): boolean {
    return sellerStateCode !== buyerStateCode;
}
