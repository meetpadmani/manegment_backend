import QRCode from 'qrcode';

/**
 * Generate a UPI payment QR code as a data URL (base64 PNG).
 * @param upiId - UPI ID (e.g., "business@upi")
 * @param payeeName - Name of the payee
 * @param amount - Amount in rupees (not paise)
 * @param transactionNote - Transaction reference/note
 * @returns base64 data URL string
 */
export async function generateUpiQrCode(
    upiId: string,
    payeeName: string,
    amount: number,
    transactionNote: string
): Promise<string> {
    const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${amount}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;

    const qrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 200,
        margin: 2,
        color: {
            dark: '#000000',
            light: '#ffffff',
        },
    });

    return qrDataUrl;
}

/**
 * Generate a plain QR code from any text/url
 */
export async function generateQrCode(text: string): Promise<string> {
    return QRCode.toDataURL(text, {
        width: 200,
        margin: 2,
    });
}
