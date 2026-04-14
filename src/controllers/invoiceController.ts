import { Request, Response } from 'express';
import { Order } from '../models/Order';
import { CompanySettings } from '../models/CompanySettings';
import { Customer } from '../models/Customer';
import { AppError } from '../middleware/error';
import { generateInvoiceHtml, generateThermalReceiptHtml } from '../utils/invoiceTemplate';
import { generateA4Pdf, generateThermalPdf } from '../utils/pdf';
import { generateUpiQrCode } from '../utils/qr';
import { paiseToRupees } from '../utils/numberToWords';

async function buildInvoiceData(orderId: string, type: 'Invoice' | 'Proforma' | 'CreditNote' | 'DebitNote' = 'Invoice') {
    const order = await Order.findById(orderId);
    if (!order) throw new AppError('Order not found', 404);

    const customer = await Customer.findById(order.customerId);
    if (!customer) throw new AppError('Customer not found', 404);

    // Always look up settings by the order's own tenantId (works for both regular users and Super Admin)
    let settings = await CompanySettings.findOne({ tenantId: order.tenantId });
    if (!settings) {
        // Auto-create default settings so PDF can still be generated
        settings = await CompanySettings.create({
            companyName: 'My Business',
            gstin: '24XXXXX0000X0XX',
            stateCode: '24',
            tenantId: order.tenantId,
        });
    }

    let qrCodeDataUrl = '';
    if (settings.upiId && order.balanceDue > 0) {
        qrCodeDataUrl = await generateUpiQrCode(
            settings.upiId,
            settings.companyName,
            paiseToRupees(order.balanceDue),
            order.invoiceNumber || order.orderNumber
        );
    }

    return {
        company: {
            companyName: settings.companyName,
            gstin: settings.gstin,
            address: settings.address,
            phone: settings.phone,
            email: settings.email,
            logo: settings.logo,
            upiId: settings.upiId,
            bankName: settings.bankName,
            accountNumber: settings.accountNumber,
            ifsc: settings.ifsc,
            termsAndConditions: settings.termsAndConditions,
        },
        customer: {
            name: customer.name,
            gstin: customer.gstin,
            businessName: customer.businessName,
            billingAddress: customer.billingAddress,
            phone: customer.phone,
            email: customer.email,
        },
        invoiceNumber: order.invoiceNumber || order.orderNumber,
        orderNumber: order.orderNumber,
        date: new Date(order.createdAt).toLocaleDateString('en-IN'),
        items: order.items.map((i) => ({
            name: i.name,
            hsnCode: i.hsnCode,
            quantity: i.quantity,
            unit: 'PCS',
            unitPrice: i.unitPrice,
            discount: i.discount,
            taxableAmount: i.taxableAmount,
            gstPercent: i.gstPercent,
            cgst: i.cgst,
            sgst: i.sgst,
            igst: i.igst,
            total: i.total,
        })),
        subtotal: order.subtotal,
        discountTotal: order.discountTotal,
        taxableAmount: order.taxableAmount,
        cgstTotal: order.cgstTotal,
        sgstTotal: order.sgstTotal,
        igstTotal: order.igstTotal,
        totalAmount: order.totalAmount,
        paidAmount: order.paidAmount,
        balanceDue: order.balanceDue,
        isInterstate: order.isInterstate,
        paymentStatus: order.paymentStatus,
        qrCodeDataUrl,
        type,
    };
}

export const downloadInvoicePdf = async (req: Request, res: Response): Promise<void> => {
    const type = (req.query.type as any) || 'Invoice';
    const data = await buildInvoiceData(req.params.orderId, type);
    const html = generateInvoiceHtml(data);
    const pdf = await generateA4Pdf(html);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${data.invoiceNumber}.pdf"`);
    res.send(pdf);
};

export const downloadThermalReceipt = async (req: Request, res: Response): Promise<void> => {
    const data = await buildInvoiceData(req.params.orderId);
    const html = generateThermalReceiptHtml(data);
    const pdf = await generateThermalPdf(html);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${data.invoiceNumber}-thermal.pdf"`);
    res.send(pdf);
};

export const previewInvoice = async (req: Request, res: Response): Promise<void> => {
    const type = (req.query.type as any) || 'Invoice';
    const data = await buildInvoiceData(req.params.orderId, type);
    const html = generateInvoiceHtml(data);
    res.setHeader('Content-Type', 'text/html');
    res.send(html);
};
