import cron from 'node-cron';
import { Product } from '../models/Product';
import { Notification } from '../models/Notification';

/**
 * Check low stock products every 6 hours
 */
export function startLowStockJob(): void {
    cron.schedule('0 */6 * * *', async () => {
        console.log('[CRON] Checking low stock...');

        try {
            const lowStockProducts = await Product.find({
                isActive: true,
                $expr: { $lte: ['$currentStock', '$reorderPoint'] },
            });

            for (const product of lowStockProducts) {
                // One notification per product per day
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const existing = await Notification.findOne({
                    type: 'low_stock',
                    'data.productId': product._id,
                    createdAt: { $gte: today },
                });

                if (!existing) {
                    await Notification.create({
                        type: 'low_stock',
                        title: 'Low Stock Alert',
                        message: `${product.name} (${product.sku}) is low on stock. Current: ${product.currentStock}, Reorder Point: ${product.reorderPoint}`,
                        data: { productId: product._id, productName: product.name, currentStock: product.currentStock },
                    });
                }
            }

            console.log(`[CRON] ${lowStockProducts.length} products below reorder point`);
        } catch (error) {
            console.error('[CRON] Low stock check error:', error);
        }
    });

    console.log('[CRON] Low stock alert job scheduled (every 6 hours)');
}
