import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { MetricCalculator } from '../calculators/metric.calculator';

export interface ExportRow {
  metric: string;
  value: string;
  status: string;
  currency: string;
  notes: string;
}

@Injectable()
export class DashboardExportService {
  buildCsv(rows: ExportRow[], meta: { organization: string; generatedAt: string }): string {
    const header = ['Metric', 'Value', 'Status', 'Currency', 'Notes'];
    const escape = (v: unknown) => {
      const safe = MetricCalculator.sanitizeSpreadsheetCell(v).replace(/"/g, '""');
      return `"${safe}"`;
    };

    const lines = [
      `# FORME Executive Dashboard Export`,
      `# Organization: ${MetricCalculator.sanitizeSpreadsheetCell(meta.organization)}`,
      `# Generated At (UTC): ${meta.generatedAt}`,
      header.map(escape).join(','),
      ...rows.map((r) => [r.metric, r.value, r.status, r.currency, r.notes].map(escape).join(',')),
    ];
    return lines.join('\r\n');
  }

  async buildXlsx(
    rows: ExportRow[],
    meta: { organization: string; generatedAt: string; period: string },
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'FORME Enterprise Platform';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Dashboard Overview', {
      views: [{ state: 'frozen', ySplit: 6 }],
    });
    sheet.addRow(['FORME Executive Dashboard Export']).font = { size: 14, bold: true };
    sheet.addRow(['Organization', MetricCalculator.sanitizeSpreadsheetCell(meta.organization)]);
    sheet.addRow(['Period', meta.period]);
    sheet.addRow(['Generated At (UTC)', meta.generatedAt]);
    sheet.addRow([]);

    const headerRow = sheet.addRow(['Metric', 'Value', 'Status', 'Currency', 'Notes']);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF202024' },
    };

    for (const r of rows) {
      sheet.addRow([
        MetricCalculator.sanitizeSpreadsheetCell(r.metric),
        MetricCalculator.sanitizeSpreadsheetCell(r.value),
        MetricCalculator.sanitizeSpreadsheetCell(r.status),
        MetricCalculator.sanitizeSpreadsheetCell(r.currency),
        MetricCalculator.sanitizeSpreadsheetCell(r.notes),
      ]);
    }

    sheet.autoFilter = {
      from: 'A6',
      to: `E${6 + rows.length}`,
    };

    sheet.columns.forEach((col, i) => {
      col.width = i === 4 ? 48 : 22;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  buildPdf(
    rows: ExportRow[],
    meta: { organization: string; generatedAt: string; period: string; currency: string },
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Brand header
      doc.fillColor('#202024').fontSize(20).text('FORME', { continued: true });
      doc.fillColor('#737780').fontSize(11).text('   Executive Dashboard Report');
      doc.moveDown(0.5);
      doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#E8EAED').lineWidth(1).stroke();
      doc.moveDown(0.8);

      // Metadata block
      doc.fillColor('#171719').fontSize(10);
      doc.text(`Organization: ${meta.organization}`);
      doc.text(`Reporting Period: ${meta.period}`);
      doc.text(`Reporting Currency: ${meta.currency}`);
      doc.text(`Generated At (UTC): ${meta.generatedAt}`);
      doc.moveDown(1.2);

      // Table header
      const colX = [48, 175, 255, 330, 390];
      const headerY = doc.y;
      doc.rect(48, headerY - 4, 499, 20).fill('#202024');
      doc.fillColor('#FFFFFF').fontSize(9);
      doc.text('METRIC', colX[0] + 4, headerY + 2);
      doc.text('VALUE', colX[1], headerY + 2);
      doc.text('STATUS', colX[2], headerY + 2);
      doc.text('CUR', colX[3], headerY + 2);
      doc.text('NOTES', colX[4], headerY + 2);
      doc.y = headerY + 22;

      rows.forEach((r, idx) => {
        const y = doc.y;
        if (idx % 2 === 1) {
          doc.rect(48, y - 3, 499, 20).fill('#F7F8F9');
        }
        doc.fillColor('#171719').fontSize(9);
        doc.text(MetricCalculator.sanitizeSpreadsheetCell(r.metric), colX[0] + 4, y + 2, { width: 120 });
        doc.text(MetricCalculator.sanitizeSpreadsheetCell(r.value), colX[1], y + 2, { width: 75 });
        doc.text(MetricCalculator.sanitizeSpreadsheetCell(r.status), colX[2], y + 2, { width: 70 });
        doc.text(MetricCalculator.sanitizeSpreadsheetCell(r.currency), colX[3], y + 2, { width: 55 });
        doc.text(MetricCalculator.sanitizeSpreadsheetCell(r.notes), colX[4], y + 2, { width: 155 });
        doc.y = Math.max(doc.y, y + 20);
      });

      // Footer page numbers
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.fillColor('#737780').fontSize(8).text(
          `FORME Enterprise Platform · Page ${i + 1} of ${range.count}`,
          48,
          doc.page.height - 40,
          { align: 'center', width: 499 },
        );
      }

      doc.end();
    });
  }
}
