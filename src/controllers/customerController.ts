import { Request, Response } from 'express';
import { Customer } from '../models/Customer';
import { CustomerLedger } from '../models/CustomerLedger';
import { Order } from '../models/Order';
import { AppError } from '../middleware/error';
import { lookupGstin, getStateCodeFromGstin } from '../services/gstinService';

export const listCustomers = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = req.query.search as string;
    const type = req.query.type as string;

    const query: any = { isActive: true };
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
            { businessName: { $regex: search, $options: 'i' } },
        ];
    }
    if (type) query.type = type;

    const [customers, total] = await Promise.all([
        Customer.find(query).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        Customer.countDocuments(query),
    ]);

    res.json({
        success: true,
        message: 'Customers fetched',
        data: { customers, total, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const getCustomer = async (req: Request, res: Response): Promise<void> => {
    const customer = await Customer.findById(req.params.id);
    if (!customer) throw new AppError('Customer not found', 404);
    res.json({ success: true, message: 'Customer fetched', data: { customer }, errors: null });
};

export const createCustomer = async (req: Request, res: Response): Promise<void> => {
    if (req.body.gstin) {
        req.body.stateCode = getStateCodeFromGstin(req.body.gstin);
    }
    const customer = await Customer.create(req.body);
    res.status(201).json({ success: true, message: 'Customer created', data: { customer }, errors: null });
};

export const updateCustomer = async (req: Request, res: Response): Promise<void> => {
    if (req.body.gstin) {
        req.body.stateCode = getStateCodeFromGstin(req.body.gstin);
    }
    const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!customer) throw new AppError('Customer not found', 404);
    res.json({ success: true, message: 'Customer updated', data: { customer }, errors: null });
};

export const deleteCustomer = async (req: Request, res: Response): Promise<void> => {
    const customer = await Customer.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!customer) throw new AppError('Customer not found', 404);
    res.json({ success: true, message: 'Customer deleted', data: null, errors: null });
};

export const lookupGstinDetails = async (req: Request, res: Response): Promise<void> => {
    const { gstin } = req.params;
    const info = await lookupGstin(gstin);

    if (!info) {
        res.json({ success: true, message: 'GSTIN lookup returned no results (API may not be configured)', data: null, errors: null });
        return;
    }

    res.json({ success: true, message: 'GSTIN details fetched', data: { gstinInfo: info }, errors: null });
};

export const getCustomerLedger = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const [entries, total] = await Promise.all([
        CustomerLedger.find({ customerId: req.params.id }).skip((page - 1) * limit).limit(limit).sort({ date: -1 }),
        CustomerLedger.countDocuments({ customerId: req.params.id }),
    ]);

    res.json({
        success: true,
        message: 'Customer ledger fetched',
        data: { entries, total, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const getCustomerOrders = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const [orders, total] = await Promise.all([
        Order.find({ customerId: req.params.id }).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        Order.countDocuments({ customerId: req.params.id }),
    ]);

    res.json({
        success: true,
        message: 'Customer orders fetched',
        data: { orders, total, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const getCustomerStatement = async (req: Request, res: Response): Promise<void> => {
    const customer = await Customer.findById(req.params.id);
    if (!customer) throw new AppError('Customer not found', 404);

    const ledger = await CustomerLedger.find({ customerId: req.params.id }).sort({ date: 1 });

    res.json({
        success: true,
        message: 'Customer statement fetched',
        data: {
            customer: { name: customer.name, businessName: customer.businessName, gstin: customer.gstin },
            ledger,
            outstandingBalance: customer.outstandingBalance,
        },
        errors: null,
    });
};
