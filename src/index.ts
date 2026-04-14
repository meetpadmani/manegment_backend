import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { env } from './config/env';
import { connectDB } from './config/db';
import { errorHandler } from './middleware/error';

// Middleware for protection
import { authenticate } from './middleware/auth';
import { tenantMiddleware } from './middleware/tenant';

// Routes
import devRoutes from './routes/dev';
import authRoutes from './routes/auth';
import plansRoutes from './routes/plans';
import superAdminRoutes from './routes/superAdmin';
import subscriptionRoutes from './routes/subscription';
import userRoutes from './routes/users';
import productRoutes from './routes/products';
import supplierRoutes from './routes/suppliers';
import customerRoutes from './routes/customers';
import orderRoutes from './routes/orders';
import paymentRoutes from './routes/payments';
import invoiceRoutes from './routes/invoices';
import returnRoutes from './routes/returns';
import expenseRoutes from './routes/expenses';
import notificationRoutes from './routes/notifications';
import analyticsRoutes from './routes/analytics';
import reportRoutes from './routes/reports';
import settingsRoutes from './routes/settings';
import shippingRoutes from './routes/shipping';
import apiSettingsRoutes from './routes/apiSettings';

// Cron jobs
import { startOverduePaymentJob } from './jobs/overduePayments';
import { startLowStockJob } from './jobs/lowStockAlerts';
import { startRecurringOrderJob } from './jobs/recurringOrders';
import { startTrialReminderJob } from './jobs/trialReminder';
import { startTrialExpiredCheckJob } from './jobs/trialExpiredCheck';
import { startPastDueFollowUpJob } from './jobs/pastDueFollowUp';

const app = express();

// ─── IMPORTANT: Webhook route MUST be before express.json() ─────────────────
// The subscription router handles express.raw() internally for the webhook
// We mount it early so the raw body is preserved for HMAC verification.
app.use('/api/subscription', subscriptionRoutes);

// ─── General Middleware ──────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
    origin: (origin, callback) => {
        const allowed = [env.FRONTEND_URL, 'http://192.168.1.41:5173', 'http://192.168.56.1:5173'];
        if (!origin || allowed.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// ─── 1. PUBLIC ROUTES ───────────────────────────────────────────────────────
app.use('/api/dev', devRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/plans', plansRoutes);

// ─── 2. SUPER ADMIN ROUTES ──────────────────────────────────────────────────
app.use('/api/super-admin', superAdminRoutes);

// ─── 3. TENANT PRIVATE ROUTES ───────────────────────────────────────────────
app.use(authenticate);
app.use(tenantMiddleware);

app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/shipping', shippingRoutes);
app.use('/api/api-settings', apiSettingsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
    res.json({ success: true, message: 'OMNI API is running', data: { timestamp: new Date() }, errors: null });
});

// Global error handler
app.use(errorHandler);

// Start server
const start = async () => {
    await connectDB();

    // Existing cron jobs
    startOverduePaymentJob();
    startLowStockJob();
    startRecurringOrderJob();

    // Subscription / trial cron jobs
    startTrialReminderJob();
    startTrialExpiredCheckJob();
    startPastDueFollowUpJob();

    app.listen(env.PORT, '0.0.0.0', () => {
        console.log(`🚀 OMNI API running on port ${env.PORT}`);
        console.log(`📡 Network access on: http://192.168.1.15:${env.PORT}`);
        console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
};

start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
});

export default app;
