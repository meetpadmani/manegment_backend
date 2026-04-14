import { Order } from '../models/Order';

/**
 * Generate auto-incrementing invoice number in format INV-YYYY-0001
 * Resets every financial year (April to March in India)
 */
export async function generateInvoiceNumber(): Promise<string> {
    const now = new Date();
    const month = now.getMonth(); // 0-indexed
    const year = month >= 3 ? now.getFullYear() : now.getFullYear() - 1; // FY starts April

    const prefix = `INV-${year}-`;

    // Find the last invoice number for this financial year
    const lastOrder = await Order.findOne({
        invoiceNumber: { $regex: `^${prefix}` },
    })
        .sort({ invoiceNumber: -1 })
        .select('invoiceNumber')
        .lean();

    let nextNumber = 1;
    if (lastOrder && lastOrder.invoiceNumber) {
        const lastNum = parseInt(lastOrder.invoiceNumber.replace(prefix, ''), 10);
        nextNumber = lastNum + 1;
    }

    return `${prefix}${nextNumber.toString().padStart(4, '0')}`;
}

/**
 * Generate order number in format ORD-YYYYMMDD-XXXX
 */
export async function generateOrderNumber(): Promise<string> {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `ORD-${dateStr}-`;

    const lastOrder = await Order.findOne({
        orderNumber: { $regex: `^${prefix}` },
    })
        .sort({ orderNumber: -1 })
        .select('orderNumber')
        .lean();

    let nextNumber = 1;
    if (lastOrder && lastOrder.orderNumber) {
        const lastNum = parseInt(lastOrder.orderNumber.replace(prefix, ''), 10);
        nextNumber = lastNum + 1;
    }

    return `${prefix}${nextNumber.toString().padStart(4, '0')}`;
}

/**
 * Generate credit note number in format CN-YYYY-0001
 */
export async function generateCreditNoteNumber(): Promise<string> {
    const { Return } = await import('../models/Return');
    const now = new Date();
    const month = now.getMonth();
    const year = month >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const prefix = `CN-${year}-`;

    const lastReturn = await Return.findOne({
        creditNoteNumber: { $regex: `^${prefix}` },
    })
        .sort({ creditNoteNumber: -1 })
        .select('creditNoteNumber')
        .lean();

    let nextNumber = 1;
    if (lastReturn && lastReturn.creditNoteNumber) {
        const lastNum = parseInt(lastReturn.creditNoteNumber.replace(prefix, ''), 10);
        nextNumber = lastNum + 1;
    }

    return `${prefix}${nextNumber.toString().padStart(4, '0')}`;
}

/**
 * Generate purchase order number in format PO-YYYYMMDD-XXXX
 */
export async function generatePONumber(): Promise<string> {
    const { PurchaseOrder } = await import('../models/PurchaseOrder');
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `PO-${dateStr}-`;

    const lastPO = await PurchaseOrder.findOne({
        poNumber: { $regex: `^${prefix}` },
    })
        .sort({ poNumber: -1 })
        .select('poNumber')
        .lean();

    let nextNumber = 1;
    if (lastPO && lastPO.poNumber) {
        const lastNum = parseInt(lastPO.poNumber.replace(prefix, ''), 10);
        nextNumber = lastNum + 1;
    }

    return `${prefix}${nextNumber.toString().padStart(4, '0')}`;
}

/**
 * Generate return number in format RET-YYYYMMDD-XXXX
 */
export async function generateReturnNumber(): Promise<string> {
    const { Return } = await import('../models/Return');
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `RET-${dateStr}-`;

    const lastReturn = await Return.findOne({
        returnNumber: { $regex: `^${prefix}` },
    })
        .sort({ returnNumber: -1 })
        .select('returnNumber')
        .lean();

    let nextNumber = 1;
    if (lastReturn && lastReturn.returnNumber) {
        const lastNum = parseInt(lastReturn.returnNumber.replace(prefix, ''), 10);
        nextNumber = lastNum + 1;
    }

    return `${prefix}${nextNumber.toString().padStart(4, '0')}`;
}
