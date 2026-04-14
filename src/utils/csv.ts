import { Parser } from '@json2csv/plainjs';
import { Response } from 'express';

/**
 * Generate a CSV file and send as download response
 */
export function generateCsv(
    res: Response,
    filename: string,
    fields: { label: string; value: string }[],
    data: Record<string, any>[]
): void {
    const parser = new Parser({ fields });
    const csv = parser.parse(data);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    res.send(csv);
}
