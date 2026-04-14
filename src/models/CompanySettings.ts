import mongoose, { Schema, Document } from 'mongoose';

export interface ICompanySettings extends Document {
    companyName: string;
    gstin: string;
    logo: string;
    address: {
        line1: string;
        line2: string;
        city: string;
        state: string;
        pincode: string;
    };
    stateCode: string;
    upiId: string;
    bankName: string;
    accountNumber: string;
    ifsc: string;
    termsAndConditions: string;
    phone: string;
    email: string;
    website: string;
    tenantId: mongoose.Types.ObjectId;
}

const companySettingsSchema = new Schema<ICompanySettings>(
    {
        companyName: { type: String, required: true },
        gstin: { type: String, required: true },
        logo: { type: String, default: '' },
        address: {
            line1: { type: String, default: '' },
            line2: { type: String, default: '' },
            city: { type: String, default: '' },
            state: { type: String, default: '' },
            pincode: { type: String, default: '' },
        },
        stateCode: { type: String, required: true },
        upiId: { type: String, default: '' },
        bankName: { type: String, default: '' },
        accountNumber: { type: String, default: '' },
        ifsc: { type: String, default: '' },
        termsAndConditions: { type: String, default: '' },
        phone: { type: String, default: '' },
        email: { type: String, default: '' },
        website: { type: String, default: '' },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    },
    { timestamps: true }
);

export const CompanySettings = mongoose.model<ICompanySettings>('CompanySettings', companySettingsSchema);
