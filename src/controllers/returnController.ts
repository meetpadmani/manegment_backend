import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Return } from '../models/Return';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { StockEntry } from '../models/StockEntry';
import { Customer } from '../models/Customer';
import { CustomerLedger } from '../models/CustomerLedger';
import { AppError } from '../middleware/error';
import { generateReturnNumber, generateCreditNoteNumber } from '../utils/invoiceNumber';

export const listReturns = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const [returns, total] = await Promise.all([
        Return.find().populate('orderId', 'orderNumber').populate('customerId', 'name').populate('processedBy', 'name').skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        Return.countDocuments(),
    ]);

    res.json({ success: true, message: 'Returns fetched', data: { returns, total, page, pages: Math.ceil(total / limit) }, errors: null });
};

export const processReturn = async (req: Request, res: Response): Promise<void> => {
    const { orderId, items, reason, refundMethod } = req.body;

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const order = await Order.findById(orderId).session(session);
        if (!order) throw new AppError('Order not found', 404);

        const returnNumber = await generateReturnNumber();
        const creditNoteNumber = await generateCreditNoteNumber();

        let refundAmount = 0;
        const returnItems: any[] = [];

        for (const item of items) {
            const orderItem = order.items.find((oi) => oi.productId.toString() === item.productId);
            if (!orderItem) throw new AppError(`Item ${item.productId} not in order`, 400);

            const unitTotal = orderItem.total / orderItem.quantity;
            const itemRefund = Math.round(unitTotal * item.quantity);
            refundAmount += itemRefund;

            returnItems.push({
                productId: item.productId,
                name: orderItem.name,
                quantity: item.quantity,
                unitPrice: orderItem.unitPrice,
                total: itemRefund,
            });

            // Restore stock
            await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: item.quantity } }, { session });
            await StockEntry.create([{
                productId: item.productId, type: 'IN', quantity: item.quantity,
                reason: `Return: ${returnNumber}`, referenceType: 'Return',
                referenceId: new mongoose.Types.ObjectId(), userId: req.user!.userId,
            }], { session });
        }

        const returnDoc = new Return({
            orderId, customerId: order.customerId, returnNumber, creditNoteNumber,
            items: returnItems, reason, refundAmount, refundMethod: refundMethod || 'CreditNote',
            status: 'Completed', date: new Date(), processedBy: req.user!.userId,
        });
        await returnDoc.save({ session });

        // Update customer balance
        const customer = await Customer.findById(order.customerId).session(session);
        if (customer) {
            customer.outstandingBalance -= refundAmount;
            await customer.save({ session });

            await CustomerLedger.create([{
                customerId: order.customerId, type: 'CREDIT_NOTE', referenceId: returnDoc._id,
                referenceNumber: creditNoteNumber, amount: -refundAmount,
                runningBalance: customer.outstandingBalance, date: new Date(),
                description: `Credit Note ${creditNoteNumber} for return ${returnNumber}`,
            }], { session });
        }

        await session.commitTransaction();
        res.status(201).json({ success: true, message: 'Return processed', data: { return: returnDoc }, errors: null });
    } catch (error) {
        await session.abortTransaction();
        throw error;
    } finally {
        session.endSession();
    }
};
