import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { ApiSettings } from '../models/ApiSettings';

interface EmailOptions {
    to: string;
    subject: string;
    html: string;
    tenantId?: string;
}

interface SmtpConfig {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
}

/**
 * Resolve SMTP config for a tenant.
 * Priority:
 *  1. Gmail simple mode (gmailUser + gmailAppPassword) from DB
 *  2. Custom SMTP from DB (smtpHost + smtpUser + smtpPass)
 *  3. SMTP from .env fallback
 */
async function resolveSmtpConfig(tenantId?: string): Promise<SmtpConfig | null> {
    if (tenantId) {
        const s = await ApiSettings.findOne({ tenantId });

        // 1. Gmail simple mode (highest priority)
        if (s?.gmailUser && s?.gmailAppPassword) {
            return {
                host: 'smtp.gmail.com',
                port: 587,
                secure: false,
                user: s.gmailUser,
                pass: s.gmailAppPassword,
                from: s.emailFrom || s.gmailUser,
            };
        }

        // 2. Custom SMTP from DB
        if (s?.smtpHost && s?.smtpUser && s?.smtpPass) {
            return {
                host: s.smtpHost,
                port: s.smtpPort || 587,
                secure: s.smtpPort === 465,
                user: s.smtpUser,
                pass: s.smtpPass,
                from: s.emailFrom || s.smtpUser,
            };
        }
    }

    // 3. .env fallback
    if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
        return {
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_PORT === 465,
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
            from: env.EMAIL_FROM || env.SMTP_USER,
        };
    }

    return null; // not configured
}

/**
 * Create a nodemailer transporter from config
 */
function createTransporter(cfg: SmtpConfig) {
    return nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        auth: { user: cfg.user, pass: cfg.pass },
        tls: { rejectUnauthorized: false }, // allow self-signed certs
    });
}

/**
 * Internal: send an email. Falls back to console log if not configured.
 */
async function sendEmail(opts: EmailOptions): Promise<boolean> {
    const cfg = await resolveSmtpConfig(opts.tenantId);

    if (cfg) {
        try {
            const transporter = createTransporter(cfg);
            await transporter.sendMail({
                from: `OMNI <${cfg.from}>`,
                to: opts.to,
                subject: opts.subject,
                html: opts.html,
            });
            console.log(`📧 Email sent → ${opts.to}: ${opts.subject}`);
            return true;
        } catch (err: any) {
            console.error('📧 Email send error:', err?.message || err);
        }
    }

    // Fallback: console log
    console.log(`\n📧 [EMAIL NOT SENT — configure Gmail/SMTP in Settings → Integrations]`);
    console.log(`   To:      ${opts.to}`);
    console.log(`   Subject: ${opts.subject}\n`);
    return false;
}

/**
 * Verify email config — used by "Test Email" endpoint.
 * Sends a test email to the given address.
 */
export async function verifyEmailConfig(tenantId: string, testTo: string): Promise<{ ok: boolean; error?: string }> {
    const cfg = await resolveSmtpConfig(tenantId);
    if (!cfg) {
        return { ok: false, error: 'No email configuration found. Add Gmail credentials in Settings → Integrations.' };
    }
    try {
        const transporter = createTransporter(cfg);
        await transporter.verify();
        await transporter.sendMail({
            from: `OMNI <${cfg.from}>`,
            to: testTo,
            subject: '✅ OMNI Email Test — Configuration Working!',
            html: `
                <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
                    <h2 style="color:#7c3aed">✅ Email is Working!</h2>
                    <p>Your OMNI email configuration is set up correctly.</p>
                    <p><strong>Sending from:</strong> ${cfg.from}</p>
                    <p><strong>SMTP Server:</strong> ${cfg.host}:${cfg.port}</p>
                    <hr style="border:none;border-top:1px solid #eee;margin:20px 0"/>
                    <p style="color:#888;font-size:12px">This is a test email sent from OMNI Settings → Integrations</p>
                </div>
            `,
        });
        return { ok: true };
    } catch (err: any) {
        return { ok: false, error: err?.message || 'Unknown error' };
    }
}

// ── Exported email functions ───────────────────────────────────────────────

export async function sendTrialStartedEmail(tenant: any, plan: any): Promise<void> {
    await sendEmail({
        to: tenant.email,
        tenantId: tenant._id?.toString(),
        subject: `🎉 Your 7-day free trial has started — ${plan?.name || 'OMNI'}`,
        html: `
            <h2>Welcome to OMNI, ${tenant.ownerName}!</h2>
            <p>Your <strong>7-day free trial</strong> for the <strong>${plan?.name || 'selected'} Plan</strong> is now active.</p>
            <p>Your trial ends on <strong>${tenant.trialEndsAt ? new Date(tenant.trialEndsAt).toLocaleDateString('en-IN') : 'Day 7'}</strong>.</p>
            <p>On Day 8, <strong>₹${plan?.priceMonthly ? (plan.priceMonthly / 100).toFixed(2) : 'X'}</strong> will be auto-charged from your saved payment method.</p>
            <p>You can cancel anytime before Day 7 from your <a href="${env.FRONTEND_URL}/app/settings">Settings → Subscription</a>.</p>
            <p>The ₹1 authorization charge will be refunded within 2-3 business days.</p>
            <br/><p>— Team OMNI</p>
        `,
    });
}

export async function sendTrialEndingReminderEmail(tenant: any, plan: any): Promise<void> {
    const chargeDate = tenant.trialEndsAt
        ? new Date(tenant.trialEndsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
        : 'tomorrow';
    const amount = plan?.priceMonthly ? `₹${(plan.priceMonthly / 100).toFixed(2)}` : '₹X';
    await sendEmail({
        to: tenant.email,
        tenantId: tenant._id?.toString(),
        subject: `⚠️ Your free trial ends tomorrow — you will be charged ${amount}`,
        html: `
            <h2>Hi ${tenant.ownerName},</h2>
            <p>Your 7-day free trial for the <strong>${plan?.name || 'OMNI'} Plan</strong> ends <strong>tomorrow</strong>.</p>
            <p><strong>${amount}</strong> will be automatically charged from your saved payment method on <strong>${chargeDate}</strong>.</p>
            <p>To cancel, visit: <a href="${env.FRONTEND_URL}/app/settings">${env.FRONTEND_URL}/app/settings</a></p>
            <p>No action needed if you wish to continue — billing happens automatically.</p>
            <br/><p>— Team OMNI</p>
        `,
    });
}

export async function sendPaymentSuccessEmail(tenant: any, amountPaise: number, plan: any): Promise<void> {
    await sendEmail({
        to: tenant.email,
        tenantId: tenant._id?.toString(),
        subject: `✅ Payment of ₹${(amountPaise / 100).toFixed(2)} received — OMNI`,
        html: `
            <h2>Payment Successful</h2>
            <p>Hi ${tenant.ownerName},</p>
            <p>We've successfully received your payment of <strong>₹${(amountPaise / 100).toFixed(2)}</strong> for the <strong>${plan?.name || 'OMNI'} Plan</strong>.</p>
            <p>Your subscription is active. Visit your dashboard: <a href="${env.FRONTEND_URL}/app">${env.FRONTEND_URL}/app</a></p>
            <br/><p>— Team OMNI</p>
        `,
    });
}

export async function sendPaymentFailedEmail(tenant: any, amount: number): Promise<void> {
    await sendEmail({
        to: tenant.email,
        tenantId: tenant._id?.toString(),
        subject: `❌ Payment failed — Action required to keep your OMNI account`,
        html: `
            <h2>Payment Failed</h2>
            <p>Hi ${tenant.ownerName},</p>
            <p>We were unable to charge <strong>₹${(amount / 100).toFixed(2)}</strong> from your saved payment method.</p>
            <p>Please update your payment method here: <a href="${env.FRONTEND_URL}/app/settings">${env.FRONTEND_URL}/app/settings</a></p>
            <p>You have a 7-day grace period before your account is suspended.</p>
            <br/><p>— Team OMNI</p>
        `,
    });
}

export async function sendCancellationEmail(tenant: any, accessUntil?: Date): Promise<void> {
    const accessDate = accessUntil
        ? accessUntil.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
        : 'the end of your billing period';
    await sendEmail({
        to: tenant.email,
        tenantId: tenant._id?.toString(),
        subject: `Subscription cancelled — OMNI`,
        html: `
            <h2>Subscription Cancelled</h2>
            <p>Hi ${tenant.ownerName},</p>
            <p>Your OMNI subscription has been cancelled. You will retain access until <strong>${accessDate}</strong>.</p>
            <p>No further charges will be made. We hope to see you again!</p>
            <p>If this was a mistake, you can resubscribe at: <a href="${env.FRONTEND_URL}/pricing">${env.FRONTEND_URL}/pricing</a></p>
            <br/><p>— Team OMNI</p>
        `,
    });
}

export async function sendSuspensionEmail(tenant: any): Promise<void> {
    await sendEmail({
        to: tenant.email,
        tenantId: tenant._id?.toString(),
        subject: `Account suspended — OMNI`,
        html: `
            <h2>Account Suspended</h2>
            <p>Hi ${tenant.ownerName},</p>
            <p>Your OMNI account has been suspended due to non-payment.</p>
            <p>To reactivate, please visit: <a href="${env.FRONTEND_URL}/pricing">${env.FRONTEND_URL}/pricing</a></p>
            <br/><p>— Team OMNI</p>
        `,
    });
}

export async function sendRefundEmail(tenant: any): Promise<void> {
    await sendEmail({
        to: tenant.email,
        tenantId: tenant._id?.toString(),
        subject: `₹1 refund initiated — OMNI`,
        html: `
            <h2>Refund Initiated</h2>
            <p>Hi ${tenant.ownerName},</p>
            <p>The ₹1 authorization charge has been refunded. It will reflect in your account within 2-3 business days.</p>
            <br/><p>— Team OMNI</p>
        `,
    });
}
