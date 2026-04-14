import { Request, Response } from 'express';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Customer } from '../models/Customer';
import { Payment } from '../models/Payment';
import { Expense } from '../models/Expense';

export const getDashboardKpis = async (_req: Request, res: Response): Promise<void> => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const [todayRevenue, monthOrders, pendingPayments, lowStockCount, monthExpenses] = await Promise.all([
        Order.aggregate([
            { $match: { createdAt: { $gte: today, $lt: tomorrow }, status: { $ne: 'Cancelled' }, type: 'Invoice' } },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } },
        ]),
        Order.countDocuments({ createdAt: { $gte: startOfMonth }, status: { $ne: 'Cancelled' } }),
        Order.aggregate([
            { $match: { paymentStatus: { $in: ['Unpaid', 'Partial'] }, status: { $ne: 'Cancelled' } } },
            { $group: { _id: null, total: { $sum: '$balanceDue' } } },
        ]),
        Product.countDocuments({ isActive: true, $expr: { $lte: ['$currentStock', '$reorderPoint'] } }),
        Expense.aggregate([
            { $match: { date: { $gte: startOfMonth } } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
    ]);

    res.json({
        success: true, message: 'Dashboard KPIs',
        data: {
            todayRevenue: todayRevenue[0]?.total || 0,
            monthOrders,
            pendingPayments: pendingPayments[0]?.total || 0,
            lowStockCount,
            monthExpenses: monthExpenses[0]?.total || 0,
        },
        errors: null,
    });
};

export const getDailyRevenueTrend = async (_req: Request, res: Response): Promise<void> => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const data = await Order.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo }, status: { $ne: 'Cancelled' }, type: 'Invoice' } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
    ]);

    res.json({ success: true, message: 'Daily revenue trend', data: { trend: data }, errors: null });
};

export const getMonthlyRevenue = async (_req: Request, res: Response): Promise<void> => {
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    const data = await Order.aggregate([
        { $match: { createdAt: { $gte: twelveMonthsAgo }, status: { $ne: 'Cancelled' }, type: 'Invoice' } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, revenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
    ]);

    res.json({ success: true, message: 'Monthly revenue', data: { months: data }, errors: null });
};

export const getTopProducts = async (_req: Request, res: Response): Promise<void> => {
    const data = await Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.productId', name: { $first: '$items.name' }, totalQty: { $sum: '$items.quantity' }, totalRevenue: { $sum: '$items.total' } } },
        { $sort: { totalRevenue: -1 } },
        { $limit: 10 },
    ]);

    res.json({ success: true, message: 'Top products', data: { products: data }, errors: null });
};

export const getTopCustomers = async (_req: Request, res: Response): Promise<void> => {
    const data = await Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: '$customerId', totalSpend: { $sum: '$totalAmount' }, orderCount: { $sum: 1 } } },
        { $sort: { totalSpend: -1 } },
        { $limit: 10 },
        { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'customer' } },
        { $unwind: '$customer' },
        { $project: { _id: 1, name: '$customer.name', businessName: '$customer.businessName', totalSpend: 1, orderCount: 1 } },
    ]);

    res.json({ success: true, message: 'Top customers', data: { customers: data }, errors: null });
};

export const getPaymentBreakdown = async (_req: Request, res: Response): Promise<void> => {
    const data = await Payment.aggregate([
        { $group: { _id: '$method', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);

    res.json({ success: true, message: 'Payment breakdown', data: { breakdown: data }, errors: null });
};

export const getOrderStatusBreakdown = async (_req: Request, res: Response): Promise<void> => {
    const data = await Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    res.json({ success: true, message: 'Order status breakdown', data: { breakdown: data }, errors: null });
};

export const getStockValuation = async (_req: Request, res: Response): Promise<void> => {
    const data = await Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$category', totalValue: { $sum: { $multiply: ['$currentStock', '$costPrice'] } }, productCount: { $sum: 1 }, totalStock: { $sum: '$currentStock' } } },
        { $sort: { totalValue: -1 } },
    ]);

    res.json({ success: true, message: 'Stock valuation by category', data: { categories: data }, errors: null });
};
