import express from 'express';
import bcrypt from 'bcrypt';
import { Plan } from '../models/Plan';
import { User } from '../models/User';
import { Tenant } from '../models/Tenant';
import { Supplier } from '../models/Supplier';
import { Product } from '../models/Product';
import { Customer } from '../models/Customer';

const router = express.Router();

router.post('/seed', async (req, res) => {
    try {
        console.log('Remote Seeding Started...');

        // 1. Create Default Plans
        const plans = await Plan.create([
            {
                name: 'Starter', slug: 'starter', description: 'Perfect for micro businesses',
                priceMonthly: 49900, priceYearly: 499000, trialDays: 7,
                limits: { maxUsers: 1, maxProducts: 50, maxOrdersPerMonth: 100 },
                features: { customDomain: false, apiAccess: false, prioritySupport: false },
                razorpayMonthlyPlanId: 'plan_starter_m', razorpayYearlyPlanId: 'plan_starter_y'
            },
            {
                name: 'Growth', slug: 'growth', description: 'For growing businesses',
                priceMonthly: 99900, priceYearly: 999000, trialDays: 7, isPopular: true,
                limits: { maxUsers: 5, maxProducts: 500, maxOrdersPerMonth: 1000 },
                features: { customDomain: true, apiAccess: false, prioritySupport: false },
                razorpayMonthlyPlanId: 'plan_growth_m', razorpayYearlyPlanId: 'plan_growth_y'
            },
            {
                name: 'Enterprise', slug: 'enterprise', description: 'For scale',
                priceMonthly: 199900, priceYearly: 1999000, trialDays: 7,
                limits: { maxUsers: 20, maxProducts: 2000, maxOrdersPerMonth: 1500 },
                features: { inventory: true, orders: true, pdfInvoice: true, upiQR: true, supplierManagement: true, purchaseOrders: true, excelExport: true, pnlReport: true }
            }
        ]);

        console.log('Plans created.');

        // 2. Create Super Admin
        const superAdminPassword = await bcrypt.hash('superadmin123', 12);
        await User.create({
            name: 'Platform Owner',
            email: 'superadmin@omni.com',
            phone: '0000000000',
            password: superAdminPassword,
            role: 'tenant_admin',
            superAdmin: true,
            isActive: true
        });

        console.log('Super Admin created.');

        res.json({ success: true, message: 'Database seeded successfully via API' });
    } catch (error: any) {
        console.error('Seeding error:', error);
        res.status(500).json({ success: false, message: 'Seeding failed', errors: [error.message] });
    }
});

export default router;
