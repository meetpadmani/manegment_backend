import { Request, Response } from 'express';
import { Product } from '../models/Product';
import { StockEntry } from '../models/StockEntry';
import { AppError } from '../middleware/error';

export const listProducts = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = req.query.search as string;
    const category = req.query.category as string;
    const lowStock = req.query.lowStock === 'true';

    const query: any = { isActive: true };
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { sku: { $regex: search, $options: 'i' } },
            { barcode: { $regex: search, $options: 'i' } },
        ];
    }
    if (category) query.category = category;
    if (lowStock) query.$expr = { $lte: ['$currentStock', '$reorderPoint'] };

    const [products, total] = await Promise.all([
        Product.find(query).populate('supplierId', 'name').skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        Product.countDocuments(query),
    ]);

    res.json({
        success: true,
        message: 'Products fetched',
        data: { products, total, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const getProduct = async (req: Request, res: Response): Promise<void> => {
    const product = await Product.findById(req.params.id).populate('supplierId', 'name');
    if (!product) throw new AppError('Product not found', 404);
    res.json({ success: true, message: 'Product fetched', data: { product }, errors: null });
};

export const createProduct = async (req: Request, res: Response): Promise<void> => {
    // ✅ Resolve tenantId: normal users get it from JWT, Super Admins must pass it in body or header
    const tenantId = req.user?.tenantId || req.body.tenantId || (req.headers['x-tenant-id'] as string);

    if (!tenantId) {
        throw new AppError('tenantId is required to create a product. Please select a tenant.', 400);
    }

    const product = await Product.create({ ...req.body, tenantId });

    // ✅ If initial stock is provided, create an opening StockEntry so inventory is tracked
    if (product.currentStock > 0) {
        await StockEntry.create({
            productId: product._id,
            type: 'IN',
            quantity: product.currentStock,
            batchNumber: '',
            expiryDate: null,
            reason: 'Opening Stock',
            referenceType: 'Manual',
            referenceId: null,
            warehouse: req.body.warehouse || 'Main',
            tenantId: product.tenantId,
            userId: req.user!.userId,
        });
    }

    res.status(201).json({ success: true, message: 'Product created', data: { product }, errors: null });
};

export const updateProduct = async (req: Request, res: Response): Promise<void> => {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!product) throw new AppError('Product not found', 404);
    res.json({ success: true, message: 'Product updated', data: { product }, errors: null });
};

export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
    const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!product) throw new AppError('Product not found', 404);
    res.json({ success: true, message: 'Product deleted', data: null, errors: null });
};

export const lookupBarcode = async (req: Request, res: Response): Promise<void> => {
    const product = await Product.findOne({ barcode: req.params.barcode, isActive: true });
    if (!product) throw new AppError('Product not found for this barcode', 404);
    res.json({ success: true, message: 'Product found', data: { product }, errors: null });
};

export const adjustStock = async (req: Request, res: Response): Promise<void> => {
    const { productId, type, quantity, batchNumber, expiryDate, reason, warehouse } = req.body;

    const product = await Product.findById(productId);
    if (!product) throw new AppError('Product not found', 404);

    // Create stock entry
    const entry = await StockEntry.create({
        productId,
        type,
        quantity,
        batchNumber: batchNumber || '',
        expiryDate: expiryDate || null,
        reason: reason || '',
        referenceType: 'Manual',
        warehouse: warehouse || 'Main',
        userId: req.user!.userId,
    });

    // Update product stock
    if (type === 'IN') {
        product.currentStock += quantity;
    } else if (type === 'OUT') {
        product.currentStock -= quantity;
    } else {
        // ADJUSTMENT - set to absolute value
        product.currentStock = quantity;
    }

    await product.save();

    res.json({ success: true, message: 'Stock adjusted', data: { entry, currentStock: product.currentStock }, errors: null });
};

export const getStockHistory = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const query: any = {};
    if (req.params.productId) query.productId = req.params.productId;

    const [entries, total] = await Promise.all([
        StockEntry.find(query).populate('productId', 'name sku').populate('userId', 'name').skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        StockEntry.countDocuments(query),
    ]);

    res.json({
        success: true,
        message: 'Stock history fetched',
        data: { entries, total, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const getLowStockProducts = async (_req: Request, res: Response): Promise<void> => {
    const products = await Product.find({
        isActive: true,
        $expr: { $lte: ['$currentStock', '$reorderPoint'] },
    }).sort({ currentStock: 1 });

    res.json({
        success: true,
        message: 'Low stock products fetched',
        data: { products, count: products.length },
        errors: null,
    });
};

export const getCategories = async (_req: Request, res: Response): Promise<void> => {
    const categories = await Product.distinct('category', { isActive: true });
    res.json({ success: true, message: 'Categories fetched', data: { categories }, errors: null });
};
