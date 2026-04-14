import mongoose, { Schema, Document } from 'mongoose';

export interface IApiSettings extends Document {
    tenantId: mongoose.Types.ObjectId;

    // Razorpay
    razorpayKeyId: string;
    razorpayKeySecret: string;

    // WhatsApp (Evolution API)
    evolutionApiUrl: string;
    evolutionApiKey: string;
    evolutionInstanceName: string;

    // SMS (Fast2SMS)
    fast2smsApiKey: string;

    // Shiprocket
    shiprocketEmail: string;
    shiprocketPassword: string;

    // GSTIN Verification
    gstinApiKey: string;

    // Gmail (simple mode — just email + app password)
    gmailUser: string;
    gmailAppPassword: string;

    // SMTP Email (advanced custom config)
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    emailFrom: string;

    // Google Sheets
    googleSheetsSpreadsheetId: string;
    googleServiceAccountJson: string;
}

const apiSettingsSchema = new Schema<IApiSettings>(
    {
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, unique: true, index: true },

        // Razorpay
        razorpayKeyId: { type: String, default: '' },
        razorpayKeySecret: { type: String, default: '' },

        // WhatsApp
        evolutionApiUrl: { type: String, default: '' },
        evolutionApiKey: { type: String, default: '' },
        evolutionInstanceName: { type: String, default: 'default' },

        // SMS
        fast2smsApiKey: { type: String, default: '' },

        // Shiprocket
        shiprocketEmail: { type: String, default: '' },
        shiprocketPassword: { type: String, default: '' },

        // GSTIN
        gstinApiKey: { type: String, default: '' },

        // Gmail simple mode
        gmailUser: { type: String, default: '' },
        gmailAppPassword: { type: String, default: '' },

        // SMTP advanced
        smtpHost: { type: String, default: '' },
        smtpPort: { type: Number, default: 587 },
        smtpUser: { type: String, default: '' },
        smtpPass: { type: String, default: '' },
        emailFrom: { type: String, default: '' },

        // Google Sheets
        googleSheetsSpreadsheetId: { type: String, default: '' },
        googleServiceAccountJson: { type: String, default: '' },
    },
    { timestamps: true }
);

export const ApiSettings = mongoose.model<IApiSettings>('ApiSettings', apiSettingsSchema);
