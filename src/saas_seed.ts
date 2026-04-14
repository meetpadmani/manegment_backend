import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import { env } from './config/env';

// Models
import { User } from './models/User';
import { Plan } from './models/Plan';
import { Tenant } from './models/Tenant';
import { CompanySettings } from './models/CompanySettings';
import { Product } from './models/Product';
import { Supplier } from './models/Supplier';
import { Customer } from './models/Customer';

dotenv.config();

const MONGO_URI = env.MONGODB_URI;

async function seed() {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected.');

    console.log('Clearing database for fresh SaaS seed...');
    if (!mongoose.connection.db) throw new Error('Database connection failed');
    await mongoose.connection.db.dropDatabase();

    console.log('1. Creating Default Plans...');
    const plans = await Plan.create([
        {
            name: 'Starter',
            slug: 'starter',
            description: 'Perfect for micro businesses',
            priceMonthly: 49900,
            priceYearly: 499000,
            trialDays: 7,
            limits: { maxUsers: 1, maxProducts: 50, maxOrdersPerMonth: 30 },
            features: {
                inventory: true,
                orders: true,
                pdfInvoice: true,
                barcodeScanner: true,
                customerLedger: true,
                upiQR: true
            }
        },
        {
            name: 'Growth',
            slug: 'growth',
            description: 'Best for expanding shops',
            priceMonthly: 99900,
            priceYearly: 999000,
            trialDays: 7,
            isPopular: true,
            limits: { maxUsers: 5, maxProducts: 500, maxOrdersPerMonth: 300 },
            features: {
                inventory: true,
                orders: true,
                pdfInvoice: true,
                barcodeScanner: true,
                customerLedger: true,
                upiQR: true,
                supplierManagement: true,
                purchaseOrders: true,
                expenseTracker: true,
                excelExport: true
            }
        },
        {
            name: 'Business',
            slug: 'business',
            description: 'Advanced features for growing teams',
            priceMonthly: 199900,
            priceYearly: 1999000,
            trialDays: 7,
            limits: { maxUsers: 20, maxProducts: 2000, maxOrdersPerMonth: 1500 },
            features: {
                inventory: true,
                orders: true,
                pdfInvoice: true,
                barcodeScanner: true,
                customerLedger: true,
                upiQR: true,
                supplierManagement: true,
                purchaseOrders: true,
                expenseTracker: true,
                excelExport: true,
                csvExport: true,
                whatsappNotifications: true,
                recurringOrders: true,
                returnOrders: true,
                pnlReport: true,
                gstr1Report: true
            }
        },
        {
            name: 'Enterprise',
            slug: 'enterprise',
            description: 'Infinite scale for large enterprises',
            priceMonthly: 499900,
            priceYearly: 4999000,
            trialDays: 7,
            limits: { maxUsers: 99999, maxProducts: 99999, maxOrdersPerMonth: 99999 },
            features: {
                inventory: true, purchaseOrders: true,
                supplierManagement: true, orders: true,
                recurringOrders: true, returnOrders: true, upiQR: true,
                pdfInvoice: true, whatsappNotifications: true,
                gstr1Report: true, pnlReport: true,
                agingReport: true, stockValuation: true, excelExport: true, csvExport: true,
                expenseTracker: true, barcodeScanner: true, customerLedger: true
            }
        }
    ]);

    console.log('2. Creating Super Admin...');
    const superAdmin = await User.create({
        name: 'Platform Owner',
        email: process.env.SUPER_ADMIN_EMAIL || 'superadmin@omni.com',
        phone: '0000000000',
        password: process.env.SUPER_ADMIN_PASSWORD || 'superadmin123',
        role: 'tenant_admin',
        superAdmin: true,
        isActive: true
    });

    console.log('3. Creating Demo Tenant (Growth Plan)...');
    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + 7);

    const demoTenant = await Tenant.create({
        businessName: 'Demo Retail Hub',
        ownerName: 'Demo Owner',
        email: 'demo@retailhub.com',
        phone: '9876543210',
        planId: plans[1]._id, // Growth
        planSlug: plans[1].slug,
        subscriptionStatus: 'trial',
        trialEndsAt: trialEnd,
        isActive: true
    });

    console.log('4. Creating Tenant Admin User...');
    await User.create({
        name: 'Demo Admin',
        email: 'demo@retailhub.com',
        phone: '9876543210',
        password: 'demo123',
        role: 'tenant_admin',
        tenantId: demoTenant._id,
        isActive: true
    });

    console.log('5. Seeding Demo Data for Tenant...');
    const supplier = await Supplier.create({
        name: 'Demo Supplier Corp',
        tenantId: demoTenant._id,
        isActive: true
    });

    await Product.create({
        name: 'SaaS Demo Laptop',
        sku: 'DEMO-LAPTOP-01',
        costPrice: 5000000,
        sellingPrice: 7500000,
        gstPercent: 18,
        tenantId: demoTenant._id,
        supplierId: supplier._id
    });

    await Customer.create({
        name: 'SaaS Demo Customer',
        phone: '9999999999',
        tenantId: demoTenant._id
    });

    console.log('SaaS Database seeded successfully!');
    console.log('-----------------------------------');
    console.log(`Super Admin: ${superAdmin.email} | superadmin123`);
    console.log(`Demo Tenant Admin: demo@retailhub.com | demo123`);
    console.log('-----------------------------------');

    await mongoose.disconnect();
    process.exit(0);
}

seed().catch((err) => {
    console.error(err);
    process.exit(1);
});
