import { google } from 'googleapis';
import { env } from '../config/env';

/**
 * Push a row to a configured Google Sheet (non-blocking)
 */
export async function pushToGoogleSheet(rowData: {
    date: string;
    invoiceNo: string;
    customerName: string;
    gstin: string;
    items: string;
    taxable: number;
    gst: number;
    total: number;
    paymentStatus: string;
}): Promise<boolean> {
    if (!env.GOOGLE_SHEETS_SPREADSHEET_ID || !env.GOOGLE_SERVICE_ACCOUNT_JSON) {
        console.warn('Google Sheets not configured, skipping sync');
        return false;
    }

    try {
        let credentials: any;
        try {
            credentials = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
        } catch {
            console.error('Invalid Google service account JSON');
            return false;
        }

        const auth = new google.auth.GoogleAuth({
            credentials,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        const sheets = google.sheets({ version: 'v4', auth });

        const values = [
            [
                rowData.date,
                rowData.invoiceNo,
                rowData.customerName,
                rowData.gstin,
                rowData.items,
                rowData.taxable / 100, // convert paise to rupees
                rowData.gst / 100,
                rowData.total / 100,
                rowData.paymentStatus,
            ],
        ];

        await sheets.spreadsheets.values.append({
            spreadsheetId: env.GOOGLE_SHEETS_SPREADSHEET_ID,
            range: 'Sheet1!A:I',
            valueInputOption: 'USER_ENTERED',
            requestBody: { values },
        });

        return true;
    } catch (error) {
        console.error('Google Sheets sync error:', error);
        return false;
    }
}
