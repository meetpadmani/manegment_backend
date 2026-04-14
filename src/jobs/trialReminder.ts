import cron from 'node-cron';
import { Tenant } from '../models/Tenant';
import { Plan } from '../models/Plan';
import { Notification } from '../models/Notification';
import { sendTrialEndingReminderEmail } from '../services/emailService';
import { sendWhatsAppMessage } from '../services/whatsappService';
import { env } from '../config/env';

export function startTrialReminderJob() {
    // Run every day at 10:00 AM
    cron.schedule('0 10 * * *', async () => {
        console.log('⏰ [Cron] Running trial ending reminder job...');

        const now = new Date();
        const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        try {
            const tenantsEndingSoon = await Tenant.find({
                subscriptionStatus: 'trial',
                trialEndsAt: { $gte: now, $lte: in24Hours },
            }).populate('planId');

            console.log(`📋 Found ${tenantsEndingSoon.length} trials ending in 24 hours`);

            for (const tenant of tenantsEndingSoon) {
                const plan = tenant.planId as any;
                const chargeDate = tenant.trialEndsAt
                    ? tenant.trialEndsAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
                    : 'tomorrow';
                const amount = plan?.priceMonthly
                    ? `₹${(plan.priceMonthly / 100).toFixed(0)}`
                    : '₹X';

                try {
                    // Send email reminder
                    await sendTrialEndingReminderEmail(tenant, plan);

                    // Send WhatsApp reminder
                    await sendWhatsAppMessage(
                        tenant.phone,
                        `⏰ Hi ${tenant.ownerName},\n\n` +
                        `Your OMNI 7-day free trial ends tomorrow on ${chargeDate}.\n\n` +
                        `${amount} will be auto-debited from your saved payment method.\n\n` +
                        `To cancel, visit: ${env.FRONTEND_URL}/app/settings\n\n` +
                        `No action needed if you wish to continue. We'll handle everything!`
                    );

                    // Create in-app notification
                    await Notification.create({
                        tenantId: tenant._id,
                        title: '⚠️ Trial ends tomorrow',
                        message: `Your free trial ends tomorrow. ${amount} will be charged on ${chargeDate}.`,
                        type: 'alert',
                        isRead: false,
                    }).catch(() => {});

                    console.log(`✅ Trial reminder sent to ${tenant.email}`);
                } catch (err) {
                    console.error(`❌ Failed to send reminder to ${tenant.email}:`, err);
                }
            }
        } catch (err) {
            console.error('Trial reminder job error:', err);
        }
    });

    console.log('✅ Trial reminder cron job registered (runs at 10 AM daily)');
}
