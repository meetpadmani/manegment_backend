import cron from 'node-cron';
import mongoose from 'mongoose';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { StockEntry } from '../models/StockEntry';
import { generateOrderNumber, generateInvoiceNumber } from '../utils/invoiceNumber';

/**
 * Recurring order creation - check every hour
 */
export function startRecurringOrderJob(): void {
    cron.schedule('0 * * * *', async () => {
        console.log('[CRON] Checking recurring orders...');

        try {
            const now = new Date();
            const recurringOrders = await Order.find({
                isRecurring: true,
                'recurringSchedule.nextDate': { $lte: now },
                status: { $ne: 'Cancelled' },
            });

            for (const template of recurringOrders) {
                // Check if end date passed
                if (template.recurringSchedule.endDate && template.recurringSchedule.endDate < now) {
                    template.isRecurring = false;
                    await template.save();
                    continue;
                }

                const session = await mongoose.startSession();
                session.startTransaction();

                try {
                    const orderNumber = await generateOrderNumber();
                    const invoiceNumber = await generateInvoiceNumber();

                    // Check stock availability
                    let stockOk = true;
                    for (const item of template.items) {
                        const product = await Product.findById(item.productId).session(session);
                        if (!product || product.currentStock < item.quantity) {
                            stockOk = false;
                            break;
                        }
                    }

                    if (stockOk) {
                        const newOrder = new Order({
                            orderNumber,
                            invoiceNumber,
                            customerId: template.customerId,
                            items: template.items,
                            subtotal: template.subtotal,
                            discountTotal: template.discountTotal,
                            taxableAmount: template.taxableAmount,
                            cgstTotal: template.cgstTotal,
                            sgstTotal: template.sgstTotal,
                            igstTotal: template.igstTotal,
                            totalAmount: template.totalAmount,
                            paidAmount: 0,
                            balanceDue: template.totalAmount,
                            status: 'Confirmed',
                            type: 'Invoice',
                            paymentStatus: 'Unpaid',
                            isInterstate: template.isInterstate,
                            notes: `Auto-created from recurring order ${template.orderNumber}`,
                            createdBy: template.createdBy,
                        });

                        await newOrder.save({ session });

                        // Deduct stock
                        for (const item of template.items) {
                            await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: -item.quantity } }, { session });
                            await StockEntry.create([{
                                productId: item.productId, type: 'OUT', quantity: item.quantity,
                                reason: `Recurring order: ${orderNumber}`, referenceType: 'Order',
                                referenceId: newOrder._id, userId: template.createdBy,
                            }], { session });
                        }

                        await session.commitTransaction();
                        console.log(`[CRON] Created recurring order ${orderNumber}`);
                    } else {
                        await session.abortTransaction();
                        console.warn(`[CRON] Insufficient stock for recurring order from ${template.orderNumber}`);
                    }
                } catch (err) {
                    await session.abortTransaction();
                    console.error(`[CRON] Recurring order error for ${template.orderNumber}:`, err);
                } finally {
                    session.endSession();
                }

                // Calculate next date
                const freq = template.recurringSchedule.frequency;
                const next = new Date(template.recurringSchedule.nextDate!);
                if (freq === 'daily') next.setDate(next.getDate() + 1);
                else if (freq === 'weekly') next.setDate(next.getDate() + 7);
                else if (freq === 'monthly') next.setMonth(next.getMonth() + 1);

                template.recurringSchedule.nextDate = next;
                await template.save();
            }

            console.log(`[CRON] Processed ${recurringOrders.length} recurring orders`);
        } catch (error) {
            console.error('[CRON] Recurring order job error:', error);
        }
    });

    console.log('[CRON] Recurring order job scheduled (hourly)');
}
