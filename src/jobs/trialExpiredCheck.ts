import cron from 'node-cron';
import { Tenant } from '../models/Tenant';
import { sendSuspensionEmail } from '../services/emailService';

export function startTrialExpiredCheckJob() {
    // Runs every day at midnight
    cron.schedule('0 0 * * *', async () => {
        console.log('⏰ [Cron] Running trial expired check job...');

        const now = new Date();

        try {
            // Find trials that have ended but payment method was NOT saved
            const expiredTrials = await Tenant.find({
                subscriptionStatus: 'trial',
                trialEndsAt: { $lt: now },
                paymentMethodSaved: false,
            });

            console.log(`📋 Found ${expiredTrials.length} expired trials without payment method`);

            for (const tenant of expiredTrials) {
                try {
                    await Tenant.findByIdAndUpdate(tenant._id, {
                        subscriptionStatus: 'expired',
                        isActive: false,
                        isSuspended: true,
                        suspendedReason: 'Trial expired without payment method',
                    });

                    await sendSuspensionEmail(tenant);
                    console.log(`✅ Expired trial handled for ${tenant.email}`);
                } catch (err) {
                    console.error(`❌ Error handling expired trial for ${tenant.email}:`, err);
                }
            }

            // Also handle trials that DID save payment method but Razorpay hasn't charged yet after 2 days grace
            const staleTrials = await Tenant.find({
                subscriptionStatus: 'trial',
                trialEndsAt: { $lt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000) }, // more than 2 days ago
                paymentMethodSaved: true,
            });

            console.log(`📋 Found ${staleTrials.length} stale trials (payment method saved but trial long expired)`);
            for (const tenant of staleTrials) {
                // These should have been handled by Razorpay webhook — log warning
                console.warn(`⚠️  Stale trial for tenant ${tenant.email} (${tenant._id}) — check Razorpay subscription ${tenant.razorpaySubscriptionId}`);
            }
        } catch (err) {
            console.error('Trial expired check job error:', err);
        }
    });

    console.log('✅ Trial expired check cron job registered (runs at midnight daily)');
}
