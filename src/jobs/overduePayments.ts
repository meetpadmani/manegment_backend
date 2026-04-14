import cron from 'node-cron';
import { Order } from '../models/Order';
import { Notification } from '../models/Notification';

/**
 * Daily 9am cron: check overdue invoices and create notifications
 */
export function startOverduePaymentJob(): void {
    // Run at 9am every day
    cron.schedule('0 9 * * *', async () => {
        console.log('[CRON] Checking overdue payments...');

        try {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            const overdueOrders = await Order.find({
                paymentStatus: { $in: ['Unpaid', 'Partial'] },
                status: { $ne: 'Cancelled' },
                type: 'Invoice',
                createdAt: { $lte: thirtyDaysAgo },
            }).populate('customerId', 'name phone');

            for (const order of overdueOrders) {
                const customer = order.customerId as any;
                const daysDiff = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / (1000 * 60 * 60 * 24));

                // Check if notification already exists for today
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const existing = await Notification.findOne({
                    type: 'overdue_payment',
                    'data.orderId': order._id,
                    createdAt: { $gte: today },
                });

                if (!existing) {
                    await Notification.create({
                        type: 'overdue_payment',
                        title: 'Overdue Payment',
                        message: `Invoice ${order.invoiceNumber} for ${customer?.name || 'Customer'} is ${daysDiff} days overdue. Balance: ₹${(order.balanceDue / 100).toFixed(2)}`,
                        data: { orderId: order._id, orderNumber: order.orderNumber, customerId: order.customerId },
                    });
                }
            }

            console.log(`[CRON] Found ${overdueOrders.length} overdue invoices`);
        } catch (error) {
            console.error('[CRON] Overdue payment check error:', error);
        }
    });

    console.log('[CRON] Overdue payment job scheduled (daily 9am)');
}
