import mongoose, { Schema, Document } from 'mongoose';

export interface IPlan extends Document {
    name: string;
    slug: string;
    description: string;
    priceMonthly: number; // in paise
    priceYearly: number; // in paise
    razorpayMonthlyPlanId: string;
    razorpayYearlyPlanId: string;
    trialDays: number;
    isActive: boolean;
    isPopular: boolean;
    limits: {
        maxUsers: number;
        maxProducts: number;
        maxOrdersPerMonth: number;
    };
    features: {
        inventory: boolean;
        bundles: boolean;
        batchTracking: boolean;
        purchaseOrders: boolean;
        supplierManagement: boolean;
        multiWarehouse: boolean;
        orders: boolean;
        proformaInvoice: boolean;
        recurringOrders: boolean;
        returnOrders: boolean;
        razorpayPayments: boolean;
        upiQR: boolean;
        pdfInvoice: boolean;
        thermalPrint: boolean;
        creditNotes: boolean;
        whatsappNotifications: boolean;
        smsNotifications: boolean;
        shiprocketShipping: boolean;
        gstr1Report: boolean;
        pnlReport: boolean;
        agingReport: boolean;
        stockValuation: boolean;
        excelExport: boolean;
        csvExport: boolean;
        tallyExport: boolean;
        googleSheetsSync: boolean;
        advancedAnalytics: boolean;
        expenseTracker: boolean;
        barcodeScanner: boolean;
        customerLedger: boolean;
        creditLimit: boolean;
    };
    createdAt: Date;
    updatedAt: Date;
}

const planSchema = new Schema<IPlan>(
    {
        name: { type: String, required: true },
        slug: { type: String, required: true, unique: true },
        description: { type: String },
        priceMonthly: { type: Number, required: true },
        priceYearly: { type: Number, required: true },
        razorpayMonthlyPlanId: { type: String },
        razorpayYearlyPlanId: { type: String },
        trialDays: { type: Number, default: 7 },
        isActive: { type: Boolean, default: true },
        isPopular: { type: Boolean, default: false },
        limits: {
            maxUsers: { type: Number, default: 1 },
            maxProducts: { type: Number, default: 100 },
            maxOrdersPerMonth: { type: Number, default: 50 },
        },
        features: {
            inventory: { type: Boolean, default: true },
            bundles: { type: Boolean, default: false },
            batchTracking: { type: Boolean, default: false },
            purchaseOrders: { type: Boolean, default: false },
            supplierManagement: { type: Boolean, default: false },
            multiWarehouse: { type: Boolean, default: false },
            orders: { type: Boolean, default: true },
            proformaInvoice: { type: Boolean, default: false },
            recurringOrders: { type: Boolean, default: false },
            returnOrders: { type: Boolean, default: false },
            razorpayPayments: { type: Boolean, default: false },
            upiQR: { type: Boolean, default: true },
            pdfInvoice: { type: Boolean, default: true },
            thermalPrint: { type: Boolean, default: false },
            creditNotes: { type: Boolean, default: false },
            whatsappNotifications: { type: Boolean, default: false },
            smsNotifications: { type: Boolean, default: false },
            shiprocketShipping: { type: Boolean, default: false },
            gstr1Report: { type: Boolean, default: false },
            pnlReport: { type: Boolean, default: false },
            agingReport: { type: Boolean, default: false },
            stockValuation: { type: Boolean, default: false },
            excelExport: { type: Boolean, default: false },
            csvExport: { type: Boolean, default: false },
            tallyExport: { type: Boolean, default: false },
            googleSheetsSync: { type: Boolean, default: false },
            advancedAnalytics: { type: Boolean, default: false },
            expenseTracker: { type: Boolean, default: false },
            barcodeScanner: { type: Boolean, default: true },
            customerLedger: { type: Boolean, default: true },
            creditLimit: { type: Boolean, default: false },
        },
    },
    { timestamps: true }
);

export const Plan = mongoose.model<IPlan>('Plan', planSchema);
