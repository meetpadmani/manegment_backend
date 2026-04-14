import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Customer } from '../models/Customer';
import { CustomerLedger } from '../models/CustomerLedger';
import { StockEntry } from '../models/StockEntry';
import { Notification } from '../models/Notification';
import { AppError } from '../middleware/error';
import { generateOrderNumber, generateInvoiceNumber } from '../utils/invoiceNumber';
import { isInterstate } from '../services/gstinService';
import { env } from '../config/env';
import { pushToGoogleSheet } from '../services/googleSheetsService';
import { formatCurrency, paiseToRupees } from '../utils/numberToWords';

export const listOrders = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string;
    const paymentStatus = req.query.paymentStatus as string;
    const type = req.query.type as string;
    const search = req.query.search as string;

    const query: any = {};
    if (status) query.status = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (type) query.type = type;
    if (search) {
        query.$or = [
            { orderNumber: { $regex: search, $options: 'i' } },
            { invoiceNumber: { $regex: search, $options: 'i' } },
        ];
    }

    // Staff can only see their own orders
    if (req.user!.role === 'tenant_staff') {
        query.createdBy = req.user!.userId;
    }

    const [orders, total] = await Promise.all([
        Order.find(query).populate('customerId', 'name businessName phone').populate('createdBy', 'name').skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        Order.countDocuments(query),
    ]);

    res.json({
        success: true,
        message: 'Orders fetched',
        data: { orders, total, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const getOrder = async (req: Request, res: Response): Promise<void> => {
    const order = await Order.findById(req.params.id)
        .populate('customerId')
        .populate('createdBy', 'name');
    if (!order) throw new AppError('Order not found', 404);
    res.json({ success: true, message: 'Order fetched', data: { order }, errors: null });
};

export const createOrder = async (req: Request, res: Response): Promise<void> => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { customerId, items, type, notes, discount } = req.body;

        const customer = await Customer.findById(customerId).session(session);
        if (!customer) throw new AppError('Customer not found', 404);

        // Determine interstate
        const interstate = isInterstate(env.COMPANY_STATE_CODE, customer.stateCode || '');

        // Calculate line items
        const orderItems: any[] = [];
        let subtotal = 0;
        let discountTotal = discount || 0;
        let taxableAmount = 0;
        let cgstTotal = 0;
        let sgstTotal = 0;
        let igstTotal = 0;

        for (const item of items) {
            const product = await Product.findById(item.productId).session(session);
            if (!product) throw new AppError(`Product ${item.productId} not found`, 404);

            // Check stock for non-draft orders
            if (type !== 'Draft' && !product.isBundle) {
                if (product.currentStock < item.quantity) {
                    // Allow negative stock (overselling)
                    // throw new AppError(`Insufficient stock for ${product.name}. Available: ${product.currentStock}`, 400);
                }
            }

            const linePrice = product.sellingPrice * item.quantity;
            const lineDiscount = item.discount || 0;
            const lineTaxable = linePrice - lineDiscount;
            const halfGst = Math.round((lineTaxable * product.gstPercent) / 200);
            const fullGst = Math.round((lineTaxable * product.gstPercent) / 100);

            const lineItem = {
                productId: product._id,
                name: product.name,
                sku: product.sku,
                hsnCode: product.hsnCode,
                quantity: item.quantity,
                unitPrice: product.sellingPrice,
                discount: lineDiscount,
                taxableAmount: lineTaxable,
                gstPercent: product.gstPercent,
                cgst: interstate ? 0 : halfGst,
                sgst: interstate ? 0 : halfGst,
                igst: interstate ? fullGst : 0,
                total: lineTaxable + (interstate ? fullGst : halfGst * 2),
            };

            orderItems.push(lineItem);
            subtotal += linePrice;
            taxableAmount += lineTaxable;
            cgstTotal += lineItem.cgst;
            sgstTotal += lineItem.sgst;
            igstTotal += lineItem.igst;
        }

        const totalAmount = taxableAmount + cgstTotal + sgstTotal + igstTotal;
        const orderNumber = await generateOrderNumber();
        let invoiceNumber = '';

        if (type === 'Invoice') {
            invoiceNumber = await generateInvoiceNumber();
        }

        const order = new Order({
            orderNumber,
            invoiceNumber,
            tenantId: customer.tenantId,
            customerId,
            items: orderItems,
            subtotal,
            discountTotal,
            taxableAmount,
            cgstTotal,
            sgstTotal,
            igstTotal,
            totalAmount,
            paidAmount: 0,
            balanceDue: totalAmount,
            status: type === 'Draft' ? 'Draft' : 'Confirmed',
            type,
            paymentStatus: 'Unpaid',
            isInterstate: interstate,
            notes: notes || '',
            createdBy: req.user!.userId,
        });

        await order.save({ session });

        // Deduct stock for confirmed orders
        if (type !== 'Draft') {
            for (const item of orderItems) {
                const product = await Product.findById(item.productId).session(session);
                if (!product) continue;

                if (product.isBundle && product.bundleItems.length > 0) {
                    // Deduct from bundle child items
                    for (const bundleItem of product.bundleItems) {
                        await Product.findByIdAndUpdate(
                            bundleItem.productId,
                            { $inc: { currentStock: -(bundleItem.quantity * item.quantity) } },
                            { session }
                        );
                        await StockEntry.create([{
                            tenantId: product.tenantId,
                            productId: bundleItem.productId,
                            type: 'OUT',
                            quantity: bundleItem.quantity * item.quantity,
                            reason: `Order: ${orderNumber} (bundle: ${product.name})`,
                            referenceType: 'Order',
                            referenceId: order._id,
                            userId: req.user!.userId,
                        }], { session });
                    }
                } else {
                    await Product.findByIdAndUpdate(
                        item.productId,
                        { $inc: { currentStock: -item.quantity } },
                        { session }
                    );
                    await StockEntry.create([{
                        tenantId: product.tenantId,
                        productId: item.productId,
                        type: 'OUT',
                        quantity: item.quantity,
                        reason: `Order: ${orderNumber}`,
                        referenceType: 'Order',
                        referenceId: order._id,
                        userId: req.user!.userId,
                    }], { session });
                }
            }

            // Update customer ledger
            await CustomerLedger.create([{
                tenantId: customer.tenantId,
                customerId,
                type: 'INVOICE',
                referenceId: order._id,
                referenceNumber: invoiceNumber || orderNumber,
                amount: totalAmount,
                runningBalance: customer.outstandingBalance + totalAmount,
                date: new Date(),
                description: `Invoice ${invoiceNumber || orderNumber}`,
            }], { session });

            // Update customer outstanding
            await Customer.findByIdAndUpdate(customerId, { $inc: { outstandingBalance: totalAmount } }, { session });

            // Create notification
            await Notification.create([{
                tenantId: customer.tenantId,
                type: 'new_order',
                title: 'New Order Created',
                message: `Order ${orderNumber} for ${customer.name} — ${formatCurrency(totalAmount)}`,
                data: { orderId: order._id, orderNumber },
            }], { session });
        }

        await session.commitTransaction();

        // Non-blocking: push to Google Sheets
        if (type === 'Invoice') {
            pushToGoogleSheet({
                date: new Date().toISOString().split('T')[0],
                invoiceNo: invoiceNumber,
                customerName: customer.name,
                gstin: customer.gstin,
                items: orderItems.map((i) => `${i.name} x${i.quantity}`).join(', '),
                taxable: taxableAmount,
                gst: cgstTotal + sgstTotal + igstTotal,
                total: totalAmount,
                paymentStatus: 'Unpaid',
            }).catch((err) => console.error('Google Sheets sync error:', err));
        }

        const populated = await Order.findById(order._id).populate('customerId', 'name businessName phone');

        res.status(201).json({
            success: true,
            message: 'Order created successfully',
            data: { order: populated },
            errors: null,
        });
    } catch (error) {
        await session.abortTransaction();
        throw error;
    } finally {
        session.endSession();
    }
};

export const updateOrderStatus = async (req: Request, res: Response): Promise<void> => {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404);

    const validTransitions: Record<string, string[]> = {
        Draft: ['Confirmed', 'Cancelled'],
        Confirmed: ['Packed', 'Cancelled'],
        Packed: ['Shipped', 'Cancelled'],
        Shipped: ['Delivered'],
        Delivered: [],
        Cancelled: [],
    };

    if (!validTransitions[order.status]?.includes(status)) {
        throw new AppError(`Cannot transition from ${order.status} to ${status}`, 400);
    }

    // If confirming a draft, deduct stock and generate invoice
    if (order.status === 'Draft' && status === 'Confirmed') {
        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            for (const item of order.items) {
                const product = await Product.findById(item.productId).session(session);
                if (!product) continue;
                if (product.currentStock < item.quantity) {
                    // Allow negative stock (overselling)
                    // throw new AppError(`Insufficient stock for ${product.name}`, 400);
                }
                await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: -item.quantity } }, { session });
                await StockEntry.create([{
                    tenantId: order.tenantId,
                    productId: item.productId, type: 'OUT', quantity: item.quantity,
                    reason: `Order confirmed: ${order.orderNumber}`, referenceType: 'Order',
                    referenceId: order._id, userId: req.user!.userId,
                }], { session });
            }

            order.status = 'Confirmed';
            order.type = 'Invoice';
            order.invoiceNumber = await generateInvoiceNumber();

            const customer = await Customer.findById(order.customerId).session(session);
            if (customer) {
                await CustomerLedger.create([{
                    tenantId: order.tenantId,
                    customerId: order.customerId, type: 'INVOICE', referenceId: order._id,
                    referenceNumber: order.invoiceNumber, amount: order.totalAmount,
                    runningBalance: customer.outstandingBalance + order.totalAmount,
                    date: new Date(), description: `Invoice ${order.invoiceNumber}`,
                }], { session });
                await Customer.findByIdAndUpdate(order.customerId, { $inc: { outstandingBalance: order.totalAmount } }, { session });
            }

            await order.save({ session });
            await session.commitTransaction();
        } catch (err) {
            await session.abortTransaction();
            throw err;
        } finally {
            session.endSession();
        }
    } else if (status === 'Cancelled' && order.status !== 'Draft') {
        // Restore stock on cancellation
        const session = await mongoose.startSession();
        session.startTransaction();
        try {
            for (const item of order.items) {
                await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: item.quantity } }, { session });
                await StockEntry.create([{
                    tenantId: order.tenantId,
                    productId: item.productId, type: 'IN', quantity: item.quantity,
                    reason: `Order cancelled: ${order.orderNumber}`, referenceType: 'Order',
                    referenceId: order._id, userId: req.user!.userId,
                }], { session });
            }
            order.status = 'Cancelled';
            await order.save({ session });
            await session.commitTransaction();
        } catch (err) {
            await session.abortTransaction();
            throw err;
        } finally {
            session.endSession();
        }
    } else {
        order.status = status as any;
        await order.save();
    }

    res.json({ success: true, message: `Order status updated to ${status}`, data: { order }, errors: null });
};

export const setupRecurringOrder = async (req: Request, res: Response): Promise<void> => {
    const { frequency, endDate } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404);

    order.isRecurring = true;
    order.recurringSchedule = {
        frequency,
        nextDate: calculateNextDate(frequency),
        endDate: endDate ? new Date(endDate) : null,
    };

    await order.save();
    res.json({ success: true, message: 'Recurring schedule set', data: { order }, errors: null });
};

function calculateNextDate(frequency: string): Date {
    const now = new Date();
    switch (frequency) {
        case 'daily': now.setDate(now.getDate() + 1); break;
        case 'weekly': now.setDate(now.getDate() + 7); break;
        case 'monthly': now.setMonth(now.getMonth() + 1); break;
    }
    return now;
}
