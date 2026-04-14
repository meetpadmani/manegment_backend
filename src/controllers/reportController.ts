import { Request, Response } from 'express';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { CustomerLedger } from '../models/CustomerLedger';
import { Customer } from '../models/Customer';
import { generateExcel } from '../utils/excel';
import { generateCsv } from '../utils/csv';
import { generateTallyVoucherXml, generateTallyStockItemXml } from '../utils/tallyXml';
import { paiseToRupees } from '../utils/numberToWords';

// GSTR-1 Report
export const getGstr1 = async (req: Request, res: Response): Promise<void> => {
    const { month, year } = req.query;
    const startDate = new Date(parseInt(year as string), parseInt(month as string) - 1, 1);
    const endDate = new Date(parseInt(year as string), parseInt(month as string), 0, 23, 59, 59);

    const orders = await Order.find({
        type: 'Invoice',
        status: { $ne: 'Cancelled' },
        createdAt: { $gte: startDate, $lte: endDate },
    }).populate('customerId', 'name gstin businessName type');

    // B2B invoices
    const b2b = orders.filter((o) => {
        const cust = o.customerId as any;
        return cust?.gstin;
    });

    // B2C summary
    const b2c = orders.filter((o) => {
        const cust = o.customerId as any;
        return !cust?.gstin;
    });

    // HSN summary
    const hsnMap: Record<string, { hsn: string; taxableValue: number; cgst: number; sgst: number; igst: number; qty: number }> = {};

    orders.forEach((order) => {
        order.items.forEach((item) => {
            const key = item.hsnCode || 'N/A';
            if (!hsnMap[key]) {
                hsnMap[key] = { hsn: key, taxableValue: 0, cgst: 0, sgst: 0, igst: 0, qty: 0 };
            }
            hsnMap[key].taxableValue += item.taxableAmount;
            hsnMap[key].cgst += item.cgst;
            hsnMap[key].sgst += item.sgst;
            hsnMap[key].igst += item.igst;
            hsnMap[key].qty += item.quantity;
        });
    });

    res.json({
        success: true, message: 'GSTR-1 report',
        data: {
            period: `${month}/${year}`,
            b2bInvoices: b2b.map((o) => ({
                invoiceNumber: o.invoiceNumber,
                date: o.createdAt,
                customerName: (o.customerId as any)?.name,
                gstin: (o.customerId as any)?.gstin,
                taxableAmount: o.taxableAmount,
                cgst: o.cgstTotal,
                sgst: o.sgstTotal,
                igst: o.igstTotal,
                total: o.totalAmount,
            })),
            b2cSummary: {
                count: b2c.length,
                taxableAmount: b2c.reduce((sum, o) => sum + o.taxableAmount, 0),
                cgst: b2c.reduce((sum, o) => sum + o.cgstTotal, 0),
                sgst: b2c.reduce((sum, o) => sum + o.sgstTotal, 0),
                igst: b2c.reduce((sum, o) => sum + o.igstTotal, 0),
                total: b2c.reduce((sum, o) => sum + o.totalAmount, 0),
            },
            hsnSummary: Object.values(hsnMap),
        },
        errors: null,
    });
};

// Profit & Loss
export const getProfitLoss = async (req: Request, res: Response): Promise<void> => {
    const { startDate, endDate } = req.query;
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    const orders = await Order.find({
        type: 'Invoice', status: { $ne: 'Cancelled' },
        createdAt: { $gte: start, $lte: end },
    });

    // Get product cost prices
    const productIds = [...new Set(orders.flatMap((o) => o.items.map((i) => i.productId.toString())))];
    const products = await Product.find({ _id: { $in: productIds } }).select('costPrice');
    const costMap = new Map(products.map((p) => [p._id.toString(), p.costPrice]));

    let totalRevenue = 0;
    let totalCost = 0;

    orders.forEach((order) => {
        order.items.forEach((item) => {
            totalRevenue += item.taxableAmount;
            const cost = costMap.get(item.productId.toString()) || 0;
            totalCost += cost * item.quantity;
        });
    });

    res.json({
        success: true, message: 'Profit & Loss',
        data: {
            period: { startDate, endDate },
            revenue: totalRevenue,
            costOfGoods: totalCost,
            grossProfit: totalRevenue - totalCost,
            grossMargin: totalRevenue > 0 ? ((totalRevenue - totalCost) / totalRevenue * 100).toFixed(2) : '0',
        },
        errors: null,
    });
};

// Aging Report
export const getAgingReport = async (_req: Request, res: Response): Promise<void> => {
    const now = new Date();
    const buckets = { '0-30': [] as any[], '30-60': [] as any[], '60-90': [] as any[], '90+': [] as any[] };

    const unpaidOrders = await Order.find({
        paymentStatus: { $in: ['Unpaid', 'Partial'] },
        status: { $ne: 'Cancelled' },
        type: 'Invoice',
    }).populate('customerId', 'name businessName');

    unpaidOrders.forEach((order) => {
        const daysDiff = Math.floor((now.getTime() - order.createdAt.getTime()) / (1000 * 60 * 60 * 24));
        const entry = {
            invoiceNumber: order.invoiceNumber,
            orderNumber: order.orderNumber,
            customer: (order.customerId as any)?.name,
            date: order.createdAt,
            totalAmount: order.totalAmount,
            balanceDue: order.balanceDue,
            daysOverdue: daysDiff,
        };

        if (daysDiff <= 30) buckets['0-30'].push(entry);
        else if (daysDiff <= 60) buckets['30-60'].push(entry);
        else if (daysDiff <= 90) buckets['60-90'].push(entry);
        else buckets['90+'].push(entry);
    });

    res.json({
        success: true, message: 'Aging report',
        data: {
            buckets,
            totals: {
                '0-30': buckets['0-30'].reduce((s, e) => s + e.balanceDue, 0),
                '30-60': buckets['30-60'].reduce((s, e) => s + e.balanceDue, 0),
                '60-90': buckets['60-90'].reduce((s, e) => s + e.balanceDue, 0),
                '90+': buckets['90+'].reduce((s, e) => s + e.balanceDue, 0),
            },
        },
        errors: null,
    });
};

// Export GSTR-1 as Excel
export const exportGstr1Excel = async (req: Request, res: Response): Promise<void> => {
    const { month, year } = req.query;
    const startDate = new Date(parseInt(year as string), parseInt(month as string) - 1, 1);
    const endDate = new Date(parseInt(year as string), parseInt(month as string), 0, 23, 59, 59);

    const orders = await Order.find({
        type: 'Invoice', status: { $ne: 'Cancelled' },
        createdAt: { $gte: startDate, $lte: endDate },
    }).populate('customerId', 'name gstin');

    const data = orders.map((o) => ({
        invoiceNo: o.invoiceNumber,
        date: new Date(o.createdAt).toLocaleDateString('en-IN'),
        customer: (o.customerId as any)?.name,
        gstin: (o.customerId as any)?.gstin || '',
        taxable: paiseToRupees(o.taxableAmount),
        cgst: paiseToRupees(o.cgstTotal),
        sgst: paiseToRupees(o.sgstTotal),
        igst: paiseToRupees(o.igstTotal),
        total: paiseToRupees(o.totalAmount),
    }));

    await generateExcel(res, `GSTR1-${month}-${year}`, 'GSTR-1', [
        { header: 'Invoice No', key: 'invoiceNo', width: 18 },
        { header: 'Date', key: 'date', width: 12 },
        { header: 'Customer', key: 'customer', width: 25 },
        { header: 'GSTIN', key: 'gstin', width: 18 },
        { header: 'Taxable (₹)', key: 'taxable', width: 15 },
        { header: 'CGST (₹)', key: 'cgst', width: 12 },
        { header: 'SGST (₹)', key: 'sgst', width: 12 },
        { header: 'IGST (₹)', key: 'igst', width: 12 },
        { header: 'Total (₹)', key: 'total', width: 15 },
    ], data);
};

// Export as CSV
export const exportGstr1Csv = async (req: Request, res: Response): Promise<void> => {
    const { month, year } = req.query;
    const startDate = new Date(parseInt(year as string), parseInt(month as string) - 1, 1);
    const endDate = new Date(parseInt(year as string), parseInt(month as string), 0, 23, 59, 59);

    const orders = await Order.find({
        type: 'Invoice', status: { $ne: 'Cancelled' },
        createdAt: { $gte: startDate, $lte: endDate },
    }).populate('customerId', 'name gstin');

    const data = orders.map((o) => ({
        invoiceNo: o.invoiceNumber,
        date: new Date(o.createdAt).toLocaleDateString('en-IN'),
        customer: (o.customerId as any)?.name,
        gstin: (o.customerId as any)?.gstin || '',
        taxable: paiseToRupees(o.taxableAmount),
        cgst: paiseToRupees(o.cgstTotal),
        sgst: paiseToRupees(o.sgstTotal),
        igst: paiseToRupees(o.igstTotal),
        total: paiseToRupees(o.totalAmount),
    }));

    generateCsv(res, `GSTR1-${month}-${year}`, [
        { label: 'Invoice No', value: 'invoiceNo' },
        { label: 'Date', value: 'date' },
        { label: 'Customer', value: 'customer' },
        { label: 'GSTIN', value: 'gstin' },
        { label: 'Taxable', value: 'taxable' },
        { label: 'CGST', value: 'cgst' },
        { label: 'SGST', value: 'sgst' },
        { label: 'IGST', value: 'igst' },
        { label: 'Total', value: 'total' },
    ], data);
};

// Tally XML export
export const exportTallyXml = async (req: Request, res: Response): Promise<void> => {
    const { startDate, endDate } = req.query;
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    const orders = await Order.find({
        type: 'Invoice', status: { $ne: 'Cancelled' },
        createdAt: { $gte: start, $lte: end },
    }).populate('customerId', 'name');

    const vouchers = orders.map((order) => ({
        voucherType: 'Sales',
        voucherNumber: order.invoiceNumber,
        date: order.createdAt,
        partyName: (order.customerId as any)?.name || 'Cash',
        items: [
            { ledgerName: (order.customerId as any)?.name || 'Cash', amount: order.totalAmount, isDeemedPositive: true },
            { ledgerName: 'Sales Account', amount: order.taxableAmount, isDeemedPositive: false },
            ...(order.cgstTotal > 0 ? [{ ledgerName: 'CGST', amount: order.cgstTotal, isDeemedPositive: false }] : []),
            ...(order.sgstTotal > 0 ? [{ ledgerName: 'SGST', amount: order.sgstTotal, isDeemedPositive: false }] : []),
            ...(order.igstTotal > 0 ? [{ ledgerName: 'IGST', amount: order.igstTotal, isDeemedPositive: false }] : []),
        ],
        narration: `Invoice ${order.invoiceNumber}`,
    }));

    const xml = generateTallyVoucherXml(vouchers);

    res.setHeader('Content-Type', 'application/xml');
    res.setHeader('Content-Disposition', 'attachment; filename="tally-export.xml"');
    res.send(xml);
};

// Stock valuation report
export const getStockValuationReport = async (_req: Request, res: Response): Promise<void> => {
    const products = await Product.find({ isActive: true }).select('name category currentStock costPrice unit');

    const report = products.map((p) => ({
        name: p.name,
        category: p.category,
        stock: p.currentStock,
        costPrice: p.costPrice,
        valuation: p.currentStock * p.costPrice,
        unit: p.unit,
    }));

    const totalValuation = report.reduce((sum, p) => sum + p.valuation, 0);

    res.json({
        success: true, message: 'Stock valuation report',
        data: { products: report, totalValuation },
        errors: null,
    });
};

// Tally stock items export
export const exportTallyStockXml = async (_req: Request, res: Response): Promise<void> => {
    const products = await Product.find({ isActive: true });

    const stockItems = products.map((p) => ({
        name: p.name,
        group: p.category,
        unit: p.unit,
        openingBalance: p.currentStock,
        openingRate: p.costPrice,
    }));

    const xml = generateTallyStockItemXml(stockItems);

    res.setHeader('Content-Type', 'application/xml');
    res.setHeader('Content-Disposition', 'attachment; filename="tally-stock-items.xml"');
    res.send(xml);
};
