import axios from 'axios';
import { env } from '../config/env';
import { ApiSettings } from '../models/ApiSettings';

// Per-tenant token cache
const tokenCache = new Map<string, { token: string; expiry: number }>();

async function getShiprocketCreds(tenantId?: string): Promise<{ email: string; password: string }> {
    if (tenantId) {
        const s = await ApiSettings.findOne({ tenantId });
        if (s?.shiprocketEmail && s?.shiprocketPassword) {
            return { email: s.shiprocketEmail, password: s.shiprocketPassword };
        }
    }
    return { email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD };
}

async function getToken(tenantId?: string): Promise<string> {
    const cacheKey = tenantId || 'global';
    const cached = tokenCache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) return cached.token;

    const creds = await getShiprocketCreds(tenantId);
    if (!creds.email || !creds.password) throw new Error('Shiprocket credentials not configured');

    const response = await axios.post(
        'https://apiv2.shiprocket.in/v1/external/auth/login',
        { email: creds.email, password: creds.password },
        { timeout: 10000 }
    );

    const token = response.data.token;
    tokenCache.set(cacheKey, { token, expiry: Date.now() + 9 * 24 * 60 * 60 * 1000 });
    return token;
}

function getHeaders(token: string) {
    return {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
    };
}

/**
 * Create a shipment order on Shiprocket
 */
export async function createShipment(orderData: {
    orderNumber: string; orderDate: string; customerName: string; phone: string;
    address: string; city: string; state: string; pincode: string;
    items: Array<{ name: string; sku: string; units: number; sellingPrice: number; }>;
    paymentMethod: 'Prepaid' | 'COD'; subTotal: number; weight: number; length: number; breadth: number; height: number;
}, tenantId?: string): Promise<{ shipmentId: string; orderId: string } | null> {
    try {
        const token = await getToken(tenantId);

        const response = await axios.post(
            'https://apiv2.shiprocket.in/v1/external/orders/create/adhoc',
            {
                order_id: orderData.orderNumber,
                order_date: orderData.orderDate,
                billing_customer_name: orderData.customerName,
                billing_last_name: '',
                billing_phone: orderData.phone,
                billing_address: orderData.address,
                billing_city: orderData.city,
                billing_state: orderData.state,
                billing_pincode: orderData.pincode,
                billing_country: 'India',
                shipping_is_billing: true,
                order_items: orderData.items,
                payment_method: orderData.paymentMethod,
                sub_total: orderData.subTotal,
                weight: orderData.weight,
                length: orderData.length,
                breadth: orderData.breadth,
                height: orderData.height,
            },
            { headers: getHeaders(token), timeout: 15000 }
        );

        return {
            shipmentId: String(response.data.shipment_id || ''),
            orderId: String(response.data.order_id || ''),
        };
    } catch (error) {
        console.error('Shiprocket create shipment error:', error);
        return null;
    }
}

/**
 * Fetch tracking details by AWB number
 */
export async function getTracking(awbNumber: string, tenantId?: string): Promise<any> {
    try {
        const token = await getToken(tenantId);

        const response = await axios.get(
            `https://apiv2.shiprocket.in/v1/external/courier/track/awb/${awbNumber}`,
            { headers: getHeaders(token), timeout: 10000 }
        );

        return response.data?.tracking_data || null;
    } catch (error) {
        console.error('Shiprocket tracking error:', error);
        return null;
    }
}
