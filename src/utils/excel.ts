import ExcelJS from 'exceljs';
import { Response } from 'express';

interface ColumnConfig {
    header: string;
    key: string;
    width?: number;
    style?: Partial<ExcelJS.Style>;
}

/**
 * Generate an Excel workbook and send as download response
 */
export async function generateExcel(
    res: Response,
    filename: string,
    sheetName: string,
    columns: ColumnConfig[],
    data: Record<string, any>[]
): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'OMNI';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(sheetName);

    // Configure columns
    worksheet.columns = columns.map((col) => ({
        header: col.header,
        key: col.key,
        width: col.width || 15,
        style: col.style,
    }));

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF6366F1' },
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

    // Add data rows
    data.forEach((row) => {
        worksheet.addRow(row);
    });

    // Auto-fit and borders
    worksheet.eachRow((row, rowNumber) => {
        row.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' },
            };
            if (rowNumber > 1) {
                cell.alignment = { vertical: 'middle' };
            }
        });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);

    await workbook.xlsx.write(res);
    res.end();
}

/**
 * Generate a simple Excel buffer for attachment (e.g., email)
 */
export async function generateExcelBuffer(
    sheetName: string,
    columns: ColumnConfig[],
    data: Record<string, any>[]
): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);

    worksheet.columns = columns.map((col) => ({
        header: col.header,
        key: col.key,
        width: col.width || 15,
    }));

    data.forEach((row) => worksheet.addRow(row));

    return Buffer.from(await workbook.xlsx.writeBuffer());
}
