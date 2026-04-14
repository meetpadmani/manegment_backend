import { Request, Response } from 'express';
import { Supplier } from '../models/Supplier';
import { PurchaseOrder } from '../models/PurchaseOrder';
import { Product } from '../models/Product';
import { StockEntry } from '../models/StockEntry';
import { AppError } from '../middleware/error';
import { generatePONumber } from '../utils/invoiceNumber';

// --- Supplier CRUD ---
export const listSuppliers = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = req.query.search as string;

    const query: any = { isActive: true };
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { contactPerson: { $regex: search, $options: 'i' } },
        ];
    }

    const [suppliers, total] = await Promise.all([
        Supplier.find(query).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        Supplier.countDocuments(query),
    ]);

    res.json({ success: true, message: 'Suppliers fetched', data: { suppliers, total, page, pages: Math.ceil(total / limit) }, errors: null });
};

export const getSupplier = async (req: Request, res: Response): Promise<void> => {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) throw new AppError('Supplier not found', 404);
    res.json({ success: true, message: 'Supplier fetched', data: { supplier }, errors: null });
};

export const createSupplier = async (req: Request, res: Response): Promise<void> => {
    const supplier = await Supplier.create(req.body);
    res.status(201).json({ success: true, message: 'Supplier created', data: { supplier }, errors: null });
};

export const updateSupplier = async (req: Request, res: Response): Promise<void> => {
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!supplier) throw new AppError('Supplier not found', 404);
    res.json({ success: true, message: 'Supplier updated', data: { supplier }, errors: null });
};

export const deleteSupplier = async (req: Request, res: Response): Promise<void> => {
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!supplier) throw new AppError('Supplier not found', 404);
    res.json({ success: true, message: 'Supplier deleted', data: null, errors: null });
};

// --- Purchase Orders ---
export const listPurchaseOrders = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string;

    const query: any = {};
    if (status) query.status = status;

    const [orders, total] = await Promise.all([
        PurchaseOrder.find(query).populate('supplierId', 'name').populate('createdBy', 'name').skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        PurchaseOrder.countDocuments(query),
    ]);

    res.json({ success: true, message: 'Purchase orders fetched', data: { orders, total, page, pages: Math.ceil(total / limit) }, errors: null });
};

export const createPurchaseOrder = async (req: Request, res: Response): Promise<void> => {
    const poNumber = await generatePONumber();
    const po = await PurchaseOrder.create({
        ...req.body,
        poNumber,
        createdBy: req.user!.userId,
    });
    res.status(201).json({ success: true, message: 'Purchase order created', data: { purchaseOrder: po }, errors: null });
};

export const updatePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
    const po = await PurchaseOrder.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!po) throw new AppError('Purchase order not found', 404);
    res.json({ success: true, message: 'Purchase order updated', data: { purchaseOrder: po }, errors: null });
};

export const receivePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) throw new AppError('Purchase order not found', 404);
    if (po.status === 'Received') throw new AppError('Already received', 400);

    // Update stock for each item
    for (const item of po.items) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: item.quantity } });
        await StockEntry.create({
            productId: item.productId,
            type: 'IN',
            quantity: item.quantity,
            reason: `PO Received: ${po.poNumber}`,
            referenceType: 'PurchaseOrder',
            referenceId: po._id,
            userId: req.user!.userId,
        });
    }

    po.status = 'Received';
    po.receivedDate = new Date();
    await po.save();

    res.json({ success: true, message: 'Purchase order received, stock updated', data: { purchaseOrder: po }, errors: null });
};
