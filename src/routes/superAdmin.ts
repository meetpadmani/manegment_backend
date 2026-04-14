import express from 'express';
import { authenticate } from '../middleware/auth';
import { Tenant } from '../models/Tenant';
import { User } from '../models/User';
import { Plan } from '../models/Plan';
import { AppError } from '../middleware/error';
import { createRazorpayPlan } from '../services/razorpayService';

const router = express.Router();

router.use(authenticate);
router.use((req, res, next) => {
    if (!req.user?.superAdmin) {
        return res.status(403).json({ success: false, message: 'Super Admin access required' });
    }
    return next();
});

// Dashboard stats
router.get('/dashboard/stats', async (req, res) => {
    const totalTenants = await Tenant.countDocuments();
    const activeTenants = await Tenant.countDocuments({ isActive: true });
    const trialTenants = await Tenant.countDocuments({ subscriptionStatus: 'trial' });
    const pastDueTenants = await Tenant.countDocuments({ subscriptionStatus: 'past_due' });
    const totalUsers = await User.countDocuments();

    const tenants = await Tenant.find().populate('planId');
    const totalMRR = tenants.reduce((acc, t) => {
        if (t.subscriptionStatus === 'active') {
            const plan = t.planId as any;
            return acc + (plan?.priceMonthly || 0);
        }
        return acc;
    }, 0);

    const recentTenants = await Tenant.find().sort({ createdAt: -1 }).limit(10).populate('planId');

    res.json({
        success: true,
        data: {
            stats: {
                totalTenants,
                activeTenants,
                trialTenants,
                pastDueTenants,
                totalUsers,
                totalMRR: totalMRR / 100,
            },
            recentTenants,
        },
    });
});

// Tenant list
router.get('/tenants', async (req, res) => {
    const tenants = await Tenant.find().sort({ createdAt: -1 }).populate('planId');
    res.json({ success: true, data: { tenants } });
});

// Update tenant
router.patch('/tenants/:id', async (req, res) => {
    const { isActive, isSuspended, planId, subscriptionStatus } = req.body;
    const update: any = {};
    if (isActive !== undefined) update.isActive = isActive;
    if (isSuspended !== undefined) update.isSuspended = isSuspended;
    if (planId) update.planId = planId;
    if (subscriptionStatus) update.subscriptionStatus = subscriptionStatus;

    const tenant = await Tenant.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!tenant) throw new AppError('Tenant not found', 404);
    res.json({ success: true, data: { tenant } });
});

// Get all plans
router.get('/plans', async (req, res) => {
    const plans = await Plan.find().sort({ priceMonthly: 1 });
    res.json({ success: true, data: { plans } });
});

// Create plan (also creates Razorpay plan)
router.post('/plans', async (req, res) => {
    const { name, slug, description, priceMonthly, priceYearly, trialDays, limits, features, isPopular } = req.body;

    // Check for existing plan with same slug
    const existingPlan = await Plan.findOne({ slug });
    if (existingPlan) throw new AppError('Plan with this slug already exists', 400);

    let razorpayMonthlyPlanId = '';
    let razorpayYearlyPlanId = '';

    // Create Razorpay plans if credentials are configured
    try {
        const rpMonthly = await createRazorpayPlan({
            name: `${name} Monthly`,
            amount: priceMonthly,
            period: 'monthly',
            description: `${description || name} - Monthly`,
        });
        razorpayMonthlyPlanId = rpMonthly.id;
    } catch (err) {
        console.warn('⚠️  Could not create Razorpay monthly plan (credentials may not be set):', (err as any)?.message);
    }

    try {
        const rpYearly = await createRazorpayPlan({
            name: `${name} Yearly`,
            amount: priceYearly,
            period: 'yearly',
            description: `${description || name} - Yearly`,
        });
        razorpayYearlyPlanId = rpYearly.id;
    } catch (err) {
        console.warn('⚠️  Could not create Razorpay yearly plan:', (err as any)?.message);
    }

    const plan = await Plan.create({
        name,
        slug,
        description,
        priceMonthly,
        priceYearly,
        trialDays: trialDays ?? 7,
        isPopular: isPopular ?? false,
        razorpayMonthlyPlanId,
        razorpayYearlyPlanId,
        limits: limits || { maxUsers: 1, maxProducts: 100, maxOrdersPerMonth: 50 },
        features: features || {},
    });

    res.status(201).json({ success: true, data: { plan } });
});

// Update plan
router.patch('/plans/:id', async (req, res) => {
    const plan = await Plan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!plan) throw new AppError('Plan not found', 404);
    res.json({ success: true, data: { plan } });
});

export default router;
