import puppeteer from 'puppeteer';

/**
 * Generate PDF from HTML string using Puppeteer
 */
export async function generatePdfFromHtml(html: string, options?: {
    format?: 'A4' | 'Letter';
    landscape?: boolean;
    width?: string;
}): Promise<Buffer> {
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });

        const pdfOptions: any = {
            printBackground: true,
            margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' },
        };

        if (options?.width) {
            // For thermal receipts
            pdfOptions.width = options.width;
            pdfOptions.height = 'auto';
        } else {
            pdfOptions.format = options?.format || 'A4';
            pdfOptions.landscape = options?.landscape || false;
        }

        const pdf = await page.pdf(pdfOptions);
        return Buffer.from(pdf);
    } finally {
        await browser.close();
    }
}

/**
 * Generate A4 PDF
 */
export async function generateA4Pdf(html: string): Promise<Buffer> {
    return generatePdfFromHtml(html, { format: 'A4' });
}

/**
 * Generate 80mm thermal receipt PDF
 */
export async function generateThermalPdf(html: string): Promise<Buffer> {
    return generatePdfFromHtml(html, { width: '80mm' });
}
