import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Payment } from '../models/Payment';
import { Order } from '../models/Order';
import { Customer } from '../models/Customer';
import { CustomerLedger } from '../models/CustomerLedger';
import { AppError } from '../middleware/error';
import { createRazorpayOrder, verifyPaymentSignature } from '../services/razorpayService';
import { generateUpiQrCode } from '../utils/qr';
import { paiseToRupees, formatCurrency } from '../utils/numberToWords';
import { env } from '../config/env';

export const recordPayment = async (req: Request, res: Response): Promise<void> => {
    const { orderId, amount, method, referenceNumber, date, notes } = req.body;

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const order = await Order.findById(orderId).session(session);
        if (!order) throw new AppError('Order not found', 404);
        if (amount > order.balanceDue) throw new AppError('Payment exceeds balance due', 400);

        const payment = new Payment({
            orderId,
            customerId: order.customerId,
            amount,
            method,
            referenceNumber: referenceNumber || '',
            date: date ? new Date(date) : new Date(),
            notes: notes || '',
            createdBy: req.user!.userId,
        });

        await payment.save({ session });

        // Update order
        order.paidAmount += amount;
        order.balanceDue -= amount;
        order.paymentStatus = order.balanceDue <= 0 ? 'Paid' : 'Partial';
        await order.save({ session });

        // Update customer
        const customer = await Customer.findById(order.customerId).session(session);
        if (customer) {
            customer.outstandingBalance -= amount;
            await customer.save({ session });

            // Add ledger entry
            await CustomerLedger.create([{
                customerId: order.customerId,
                type: 'PAYMENT',
                referenceId: payment._id,
                referenceNumber: referenceNumber || `PAY-${payment._id}`,
                amount: -amount,
                runningBalance: customer.outstandingBalance,
                date: payment.date,
                description: `Payment via ${method} for ${order.invoiceNumber || order.orderNumber}`,
            }], { session });
        }

        await session.commitTransaction();

        res.status(201).json({
            success: true,
            message: 'Payment recorded',
            data: { payment, order: { paidAmount: order.paidAmount, balanceDue: order.balanceDue, paymentStatus: order.paymentStatus } },
            errors: null,
        });
    } catch (error) {
        await session.abortTransaction();
        throw error;
    } finally {
        session.endSession();
    }
};

export const getPayments = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const orderId = req.query.orderId as string;

    const query: any = {};
    if (orderId) query.orderId = orderId;

    const [payments, total] = await Promise.all([
        Payment.find(query).populate('orderId', 'orderNumber invoiceNumber').populate('customerId', 'name').populate('createdBy', 'name').skip((page - 1) * limit).limit(limit).sort({ date: -1 }),
        Payment.countDocuments(query),
    ]);

    res.json({ success: true, message: 'Payments fetched', data: { payments, total, page, pages: Math.ceil(total / limit) }, errors: null });
};

export const createRazorpayPaymentOrder = async (req: Request, res: Response): Promise<void> => {
    const { orderId } = req.body;
    const order = await Order.findById(orderId);
    if (!order) throw new AppError('Order not found', 404);
    if (order.balanceDue <= 0) throw new AppError('No balance due', 400);

    const rpOrder = await createRazorpayOrder(
        order.balanceDue,
        'INR',
        order.orderNumber,
        { orderId: orderId, invoiceNumber: order.invoiceNumber }
    );

    res.json({
        success: true,
        message: 'Razorpay order created',
        data: {
            razorpayOrderId: rpOrder.id,
            amount: rpOrder.amount,
            currency: rpOrder.currency,
            keyId: env.RAZORPAY_KEY_ID,
        },
        errors: null,
    });
};

export const verifyRazorpayPayment = async (req: Request, res: Response): Promise<void> => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body;

    const isValid = verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
    if (!isValid) throw new AppError('Payment verification failed', 400);

    const order = await Order.findById(orderId);
    if (!order) throw new AppError('Order not found', 404);

    // Record the payment
    req.body = {
        orderId,
        amount: order.balanceDue,
        method: 'Razorpay',
        referenceNumber: razorpay_payment_id,
        notes: `Razorpay Order: ${razorpay_order_id}`,
    };

    await recordPayment(req, res);
};

export const generateUpiQr = async (req: Request, res: Response): Promise<void> => {
    const { orderId } = req.params;
    const order = await Order.findById(orderId);
    if (!order) throw new AppError('Order not found', 404);

    const settings = await import('../models/CompanySettings').then((m) => m.CompanySettings.findOne());
    if (!settings?.upiId) throw new AppError('UPI ID not configured in company settings', 400);

    const qr = await generateUpiQrCode(
        settings.upiId,
        settings.companyName,
        paiseToRupees(order.balanceDue),
        order.invoiceNumber || order.orderNumber
    );

    res.json({
        success: true,
        message: 'UPI QR generated',
        data: { qrCode: qr, amount: order.balanceDue, upiId: settings.upiId },
        errors: null,
    });
};
