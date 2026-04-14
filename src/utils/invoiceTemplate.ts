import { formatCurrency, numberToWordsIndian, paiseToRupees } from './numberToWords';

interface InvoiceCompany {
    companyName: string;
    gstin: string;
    address: { line1: string; line2: string; city: string; state: string; pincode: string };
    phone: string;
    email: string;
    logo: string;
    upiId: string;
    bankName: string;
    accountNumber: string;
    ifsc: string;
    termsAndConditions: string;
}

interface InvoiceCustomer {
    name: string;
    gstin: string;
    businessName: string;
    billingAddress: { line1: string; line2: string; city: string; state: string; pincode: string };
    phone: string;
    email: string;
}

interface InvoiceItem {
    name: string;
    hsnCode: string;
    quantity: number;
    unit: string;
    unitPrice: number; // paise
    discount: number; // paise
    taxableAmount: number; // paise
    gstPercent: number;
    cgst: number; // paise
    sgst: number; // paise
    igst: number; // paise
    total: number; // paise
}

interface InvoiceData {
    company: InvoiceCompany;
    customer: InvoiceCustomer;
    invoiceNumber: string;
    orderNumber: string;
    date: string;
    dueDate?: string;
    items: InvoiceItem[];
    subtotal: number;
    discountTotal: number;
    taxableAmount: number;
    cgstTotal: number;
    sgstTotal: number;
    igstTotal: number;
    totalAmount: number;
    paidAmount: number;
    balanceDue: number;
    isInterstate: boolean;
    paymentStatus: 'Unpaid' | 'Partial' | 'Paid';
    qrCodeDataUrl: string;
    type: 'Invoice' | 'Proforma' | 'CreditNote' | 'DebitNote';
}

export function generateInvoiceHtml(data: InvoiceData): string {
    const isProforma = data.type === 'Proforma';
    const isCreditNote = data.type === 'CreditNote';
    const isDebitNote = data.type === 'DebitNote';

    const titleMap = {
        Invoice: 'TAX INVOICE',
        Proforma: 'PROFORMA INVOICE',
        CreditNote: 'CREDIT NOTE',
        DebitNote: 'DEBIT NOTE',
    };

    const itemRows = data.items
        .map(
            (item, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${item.name}</td>
      <td>${item.hsnCode}</td>
      <td>${item.quantity} ${item.unit}</td>
      <td class="right">${formatCurrency(item.unitPrice)}</td>
      <td class="right">${formatCurrency(item.discount)}</td>
      <td class="right">${formatCurrency(item.taxableAmount)}</td>
      <td class="right">${item.gstPercent}%</td>
      ${data.isInterstate
                    ? `<td class="right">${formatCurrency(item.igst)}</td>`
                    : `<td class="right">${formatCurrency(item.cgst)}</td><td class="right">${formatCurrency(item.sgst)}</td>`
                }
      <td class="right">${formatCurrency(item.total)}</td>
    </tr>`
        )
        .join('');

    const watermark = data.paymentStatus === 'Paid' ? 'PAID' : data.paymentStatus === 'Partial' ? 'PARTIAL' : 'UNPAID';
    const watermarkColor = data.paymentStatus === 'Paid' ? '#22c55e' : data.paymentStatus === 'Partial' ? '#f59e0b' : '#ef4444';

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Inter', Arial, sans-serif; font-size: 11px; color: #1a1a2e; line-height: 1.5; }
  .invoice { max-width: 800px; margin: 0 auto; padding: 30px; position: relative; }
  .watermark {
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-30deg);
    font-size: 80px; font-weight: 900; color: ${watermarkColor}; opacity: 0.08;
    pointer-events: none; z-index: 0;
  }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; border-bottom: 3px solid #6366f1; padding-bottom: 15px; }
  .company-info h1 { font-size: 22px; color: #6366f1; margin-bottom: 3px; }
  .company-info p { font-size: 10px; color: #444; }
  .title-box { text-align: right; }
  .title-box h2 { font-size: 18px; color: #6366f1; letter-spacing: 2px; }
  .title-box p { font-size: 10px; color: #666; margin-top: 2px; }
  .invoice-meta { display: flex; justify-content: space-between; margin-bottom: 20px; }
  .meta-box { background: #f8f9fa; padding: 12px; border-radius: 6px; width: 48%; }
  .meta-box h3 { font-size: 11px; color: #6366f1; text-transform: uppercase; margin-bottom: 5px; letter-spacing: 1px; }
  .meta-box p { font-size: 10px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
  thead th { background: #6366f1; color: white; padding: 8px 6px; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; text-align: left; }
  tbody td { padding: 7px 6px; border-bottom: 1px solid #e5e5e5; font-size: 10px; }
  tbody tr:nth-child(even) { background: #f9fafb; }
  .right { text-align: right; }
  .totals { display: flex; justify-content: flex-end; margin-bottom: 15px; }
  .totals-table { width: 300px; }
  .totals-table tr td { padding: 5px 8px; font-size: 10px; }
  .totals-table tr.grand-total td { font-weight: 700; font-size: 13px; color: #6366f1; border-top: 2px solid #6366f1; }
  .amount-words { background: #f0f0ff; padding: 8px 12px; border-radius: 4px; font-size: 10px; margin-bottom: 15px; }
  .footer { display: flex; justify-content: space-between; gap: 20px; margin-top: 15px; }
  .footer-section { flex: 1; }
  .footer-section h4 { font-size: 10px; color: #6366f1; text-transform: uppercase; margin-bottom: 5px; }
  .footer-section p { font-size: 9px; color: #444; }
  .qr-section { text-align: center; }
  .qr-section img { width: 120px; height: 120px; }
  .qr-section p { font-size: 8px; color: #666; margin-top: 3px; }
  .signature { text-align: right; margin-top: 40px; border-top: 1px solid #333; padding-top: 5px; width: 200px; margin-left: auto; font-size: 10px; }
  .terms { font-size: 8px; color: #888; margin-top: 15px; padding-top: 10px; border-top: 1px solid #e5e5e5; }
  ${isProforma ? '.invoice-meta .meta-box:first-child h3::after { content: " (PROFORMA - NOT A TAX DOCUMENT)"; color: #ef4444; }' : ''}
</style>
</head>
<body>
<div class="invoice">
  <div class="watermark">${watermark}</div>
  
  <div class="header">
    <div class="company-info">
      ${data.company.logo ? `<img src="${data.company.logo}" alt="Logo" style="max-height:50px;margin-bottom:5px;">` : ''}
      <h1>${data.company.companyName}</h1>
      <p>${data.company.address.line1}${data.company.address.line2 ? ', ' + data.company.address.line2 : ''}</p>
      <p>${data.company.address.city}, ${data.company.address.state} - ${data.company.address.pincode}</p>
      <p>GSTIN: <strong>${data.company.gstin}</strong></p>
      ${data.company.phone ? `<p>Phone: ${data.company.phone}</p>` : ''}
    </div>
    <div class="title-box">
      <h2>${titleMap[data.type]}</h2>
      <p><strong>${isProforma ? 'Ref' : isCreditNote || isDebitNote ? 'Note No' : 'Invoice No'}:</strong> ${data.invoiceNumber}</p>
      <p><strong>Date:</strong> ${data.date}</p>
      <p><strong>Order:</strong> ${data.orderNumber}</p>
      ${data.dueDate ? `<p><strong>Due Date:</strong> ${data.dueDate}</p>` : ''}
    </div>
  </div>

  <div class="invoice-meta">
    <div class="meta-box">
      <h3>Bill To</h3>
      <p><strong>${data.customer.businessName || data.customer.name}</strong></p>
      <p>${data.customer.name}</p>
      <p>${data.customer.billingAddress.line1}</p>
      <p>${data.customer.billingAddress.city}, ${data.customer.billingAddress.state} - ${data.customer.billingAddress.pincode}</p>
      ${data.customer.gstin ? `<p>GSTIN: <strong>${data.customer.gstin}</strong></p>` : ''}
      <p>Phone: ${data.customer.phone}</p>
    </div>
    <div class="meta-box">
      <h3>Payment Details</h3>
      <p>Status: <strong style="color:${watermarkColor}">${data.paymentStatus}</strong></p>
      <p>Total: <strong>${formatCurrency(data.totalAmount)}</strong></p>
      <p>Paid: ${formatCurrency(data.paidAmount)}</p>
      <p>Balance Due: <strong>${formatCurrency(data.balanceDue)}</strong></p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Description</th>
        <th>HSN</th>
        <th>Qty</th>
        <th class="right">Rate</th>
        <th class="right">Disc.</th>
        <th class="right">Taxable</th>
        <th class="right">GST%</th>
        ${data.isInterstate
            ? '<th class="right">IGST</th>'
            : '<th class="right">CGST</th><th class="right">SGST</th>'
        }
        <th class="right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows}
    </tbody>
  </table>

  <div class="totals">
    <table class="totals-table">
      <tr><td>Subtotal</td><td class="right">${formatCurrency(data.subtotal)}</td></tr>
      ${data.discountTotal > 0 ? `<tr><td>Discount</td><td class="right">-${formatCurrency(data.discountTotal)}</td></tr>` : ''}
      <tr><td>Taxable Amount</td><td class="right">${formatCurrency(data.taxableAmount)}</td></tr>
      ${data.isInterstate
            ? `<tr><td>IGST</td><td class="right">${formatCurrency(data.igstTotal)}</td></tr>`
            : `<tr><td>CGST</td><td class="right">${formatCurrency(data.cgstTotal)}</td></tr>
           <tr><td>SGST</td><td class="right">${formatCurrency(data.sgstTotal)}</td></tr>`
        }
      <tr class="grand-total"><td>Grand Total</td><td class="right">${formatCurrency(data.totalAmount)}</td></tr>
    </table>
  </div>

  <div class="amount-words">
    <strong>Amount in Words:</strong> ${numberToWordsIndian(data.totalAmount)}
  </div>

  <div class="footer">
    <div class="footer-section">
      <h4>Bank Details</h4>
      <p>Bank: ${data.company.bankName}</p>
      <p>A/C No: ${data.company.accountNumber}</p>
      <p>IFSC: ${data.company.ifsc}</p>
    </div>
    ${data.qrCodeDataUrl ? `
    <div class="footer-section qr-section">
      <h4>Pay via UPI</h4>
      <img src="${data.qrCodeDataUrl}" alt="UPI QR Code" />
      <p>Scan to pay ${formatCurrency(data.balanceDue)}</p>
    </div>
    ` : ''}
    <div class="footer-section">
      <div class="signature">
        <p>Authorised Signatory</p>
        <p><strong>${data.company.companyName}</strong></p>
      </div>
    </div>
  </div>

  ${data.company.termsAndConditions ? `
  <div class="terms">
    <strong>Terms & Conditions:</strong><br>
    ${data.company.termsAndConditions.replace(/\n/g, '<br>')}
  </div>
  ` : ''}
</div>
</body>
</html>`;
}

/**
 * Generate 80mm thermal receipt HTML
 */
export function generateThermalReceiptHtml(data: InvoiceData): string {
    const itemRows = data.items
        .map(
            (item) => `
    <tr>
      <td>${item.name}</td>
      <td>${item.quantity}</td>
      <td>${formatCurrency(item.unitPrice)}</td>
      <td>${formatCurrency(item.total)}</td>
    </tr>`
        )
        .join('');

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Courier New', monospace; font-size: 10px; width: 80mm; margin: 0 auto; padding: 5mm; }
  .center { text-align: center; }
  .bold { font-weight: bold; }
  .divider { border-top: 1px dashed #333; margin: 5px 0; }
  h1 { font-size: 14px; }
  h2 { font-size: 11px; }
  table { width: 100%; font-size: 9px; }
  th, td { padding: 2px 0; text-align: left; }
  .right { text-align: right; }
  .total-row { font-weight: bold; font-size: 12px; }
  .qr { text-align: center; margin: 5px 0; }
  .qr img { width: 80px; height: 80px; }
</style>
</head>
<body>
  <div class="center bold">
    <h1>${data.company.companyName}</h1>
    <p>${data.company.address.line1}, ${data.company.address.city}</p>
    <p>GSTIN: ${data.company.gstin}</p>
    <p>Ph: ${data.company.phone}</p>
  </div>
  <div class="divider"></div>
  <div class="center">
    <h2>${data.type === 'Proforma' ? 'PROFORMA' : 'TAX INVOICE'}</h2>
  </div>
  <p>No: ${data.invoiceNumber}</p>
  <p>Date: ${data.date}</p>
  <p>Customer: ${data.customer.name}</p>
  ${data.customer.gstin ? `<p>GSTIN: ${data.customer.gstin}</p>` : ''}
  <div class="divider"></div>
  <table>
    <thead>
      <tr><th>Item</th><th>Qty</th><th>Rate</th><th class="right">Amt</th></tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="divider"></div>
  <table>
    <tr><td>Subtotal</td><td class="right">${formatCurrency(data.subtotal)}</td></tr>
    ${data.discountTotal > 0 ? `<tr><td>Discount</td><td class="right">-${formatCurrency(data.discountTotal)}</td></tr>` : ''}
    <tr><td>GST</td><td class="right">${formatCurrency(data.cgstTotal + data.sgstTotal + data.igstTotal)}</td></tr>
    <tr class="total-row"><td>TOTAL</td><td class="right">${formatCurrency(data.totalAmount)}</td></tr>
    <tr><td>Paid</td><td class="right">${formatCurrency(data.paidAmount)}</td></tr>
    <tr><td>Balance</td><td class="right">${formatCurrency(data.balanceDue)}</td></tr>
  </table>
  <div class="divider"></div>
  ${data.qrCodeDataUrl ? `
  <div class="qr">
    <img src="${data.qrCodeDataUrl}" alt="UPI QR" />
    <p>Scan to pay</p>
  </div>
  ` : ''}
  <div class="center">
    <p>Thank you for your business!</p>
  </div>
</body>
</html>`;
}
