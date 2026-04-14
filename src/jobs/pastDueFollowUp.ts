import cron from 'node-cron';
import { Tenant } from '../models/Tenant';
import { Plan } from '../models/Plan';
import { sendPaymentFailedEmail, sendSuspensionEmail } from '../services/emailService';
import { sendWhatsAppMessage } from '../services/whatsappService';
import { env } from '../config/env';

export function startPastDueFollowUpJob() {
    // Runs every day at 11:00 AM
    cron.schedule('0 11 * * *', async () => {
        console.log('⏰ [Cron] Running past-due follow-up job...');

        const now = new Date();
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        try {
            const pastDueTenants = await Tenant.find({
                subscriptionStatus: 'past_due',
            }).populate('planId');

            console.log(`📋 Found ${pastDueTenants.length} past-due tenants`);

            for (const tenant of pastDueTenants) {
                const plan = tenant.planId as any;

                try {
                    // Check how long they've been past_due
                    const pastDueSince = tenant.updatedAt || tenant.createdAt;
                    const isPastDueOver7Days = pastDueSince < sevenDaysAgo;

                    if (isPastDueOver7Days) {
                        // Suspend
                        await Tenant.findByIdAndUpdate(tenant._id, {
                            subscriptionStatus: 'suspended',
                            isActive: false,
                            isSuspended: true,
                            suspendedReason: 'Payment failed — grace period exceeded',
                        });

                        await sendSuspensionEmail(tenant);
                        await sendWhatsAppMessage(
                            tenant.phone,
                            `❌ Hi ${tenant.ownerName}, your OMNI account has been suspended due to non-payment.\n` +
                            `To reactivate, please update your payment method at: ${env.FRONTEND_URL}/app/settings`
                        );

                        console.log(`🔴 Suspended ${tenant.email} (past-due > 7 days)`);
                    } else {
                        // Send reminder
                        const amount = plan?.priceMonthly ? `₹${(plan.priceMonthly / 100).toFixed(0)}` : '₹X';

                        await sendPaymentFailedEmail(tenant, plan?.priceMonthly || 0);
                        await sendWhatsAppMessage(
                            tenant.phone,
                            `⚠️ Hi ${tenant.ownerName}, your OMNI payment of ${amount} is still pending.\n` +
                            `Please update your payment method to avoid account suspension.\n` +
                            `Visit: ${env.FRONTEND_URL}/app/settings`
                        );

                        console.log(`🟡 Reminder sent to ${tenant.email} (past-due)`);
                    }
                } catch (err) {
                    console.error(`❌ Error processing past-due tenant ${tenant.email}:`, err);
                }
            }
        } catch (err) {
            console.error('Past-due follow-up job error:', err);
        }
    });

    console.log('✅ Past-due follow-up cron job registered (runs at 11 AM daily)');
}
