import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/User';
import { env } from '../config/env';
import { AppError } from '../middleware/error';
import { Tenant } from '../models/Tenant';
import { Plan } from '../models/Plan';

function generateToken(userId: string, role: string, email: string, tenantId?: string, superAdmin: boolean = false): string {
    const payload: any = { userId, role, email, superAdmin };
    if (tenantId) payload.tenantId = tenantId;
    return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as any });
}

export const register = async (req: Request, res: Response): Promise<void> => {
    const { businessName, ownerName, email, phone, password, planSlug, gstin } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) throw new AppError('Email already registered', 400);

    const plan = await Plan.findOne({ slug: planSlug || 'starter', isActive: true });
    if (!plan) throw new AppError('Invalid subscription plan', 400);

    // Create tenant without trial dates — trial is activated after ₹1 payment
    // trialEndsAt will be set in verify-auth-charge
    const now = new Date();
    const tentativeTrialEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const tenant = await Tenant.create({
        businessName,
        ownerName,
        email,
        phone,
        gstin,
        planId: plan._id,
        planSlug: plan.slug,
        subscriptionStatus: 'trial',         // treat as trial start
        trialStartedAt: now,
        trialEndsAt: tentativeTrialEnd,       // finalized after payment verification
        paymentMethodSaved: false,            // not verified yet
        isActive: true,
    });

    const user = await User.create({
        name: ownerName,
        email,
        phone,
        password,
        role: 'tenant_admin',
        tenantId: tenant._id,
    });

    const populatedTenant = await Tenant.findById(tenant._id).populate('planId');

    const token = generateToken(
        (user._id as any).toString(),
        user.role,
        user.email,
        tenant._id.toString()
    );

    const userJson = user.toJSON();
    (userJson as any).plan = (populatedTenant?.planId as any);

    res.status(201).json({
        success: true,
        message: 'Account created successfully. Please complete payment to activate trial.',
        data: { user: userJson, token, tenant: populatedTenant },
        errors: null,
    });
};

export const login = async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) throw new AppError('Invalid email or password', 401);
    if (!user.isActive) throw new AppError('Account deactivated. Please contact support.', 403);

    const isMatch = await user.comparePassword(password);
    if (!isMatch) throw new AppError('Invalid email or password', 401);

    const token = generateToken(
        (user._id as any).toString(),
        user.role,
        user.email,
        user.tenantId?.toString(),
        user.superAdmin
    );

    let plan = null;
    let tenant = null;
    if (user.tenantId) {
        tenant = await Tenant.findById(user.tenantId).populate('planId');
        plan = tenant?.planId;
    }

    const userJson = user.toJSON();
    (userJson as any).plan = plan;

    res.json({
        success: true,
        message: 'Login successful',
        data: { user: userJson, token, tenant },
        errors: null,
    });
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
    const user = await User.findById(req.user!.userId);
    if (!user) throw new AppError('User not found', 404);

    let plan = null;
    let tenant = null;
    if (user.tenantId) {
        tenant = await Tenant.findById(user.tenantId).populate('planId');
        plan = tenant?.planId;
    }

    const userJson = user.toJSON();
    (userJson as any).plan = plan;

    res.json({
        success: true,
        message: 'User fetched',
        data: { user: userJson, tenant },
        errors: null,
    });
};

export const refreshToken = async (req: Request, res: Response): Promise<void> => {
    const user = await User.findById(req.user!.userId);
    if (!user || !user.isActive) throw new AppError('User not found or deactivated', 401);

    const token = generateToken(
        (user._id as any).toString(),
        user.role,
        user.email,
        user.tenantId?.toString(),
        user.superAdmin
    );

    res.json({
        success: true,
        message: 'Token refreshed',
        data: { token },
        errors: null,
    });
};
