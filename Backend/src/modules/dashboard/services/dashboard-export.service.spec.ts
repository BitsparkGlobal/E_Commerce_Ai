import ExcelJS from 'exceljs';
import { DashboardExportService } from './dashboard-export.service';

describe('DashboardExportService', () => {
  const service = new DashboardExportService();
  const sampleRows = [
    { metric: 'totalRevenue', value: 'N/A', status: 'unavailable', currency: 'USD', notes: 'Pending M07' },
    { metric: 'totalCustomers', value: '42', status: 'available', currency: 'USD', notes: '=SUM(A1:A2)' },
  ];

  it('builds formula-safe CSV output', () => {
    const csv = service.buildCsv(sampleRows, {
      organization: 'FORME',
      generatedAt: '2026-12-24T12:00:00.000Z',
    });
    expect(csv).toContain('# FORME Executive Dashboard Export');
    expect(csv).toContain('"\'=SUM(A1:A2)"');
  });

  it('builds a valid parseable XLSX workbook buffer', async () => {
    const buffer = await service.buildXlsx(sampleRows, {
      organization: 'FORME',
      generatedAt: '2026-12-24T12:00:00.000Z',
      period: '2026-11-24 to 2026-12-24',
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = wb.getWorksheet('Dashboard Overview');
    expect(sheet).toBeDefined();
    expect(sheet?.getCell('A6').value).toBe('Metric');
    expect(sheet?.getCell('E8').value).toBe("'=SUM(A1:A2)");
  });

  it('builds a valid PDF buffer starting with %PDF-', async () => {
    const buffer = await service.buildPdf(sampleRows, {
      organization: 'FORME',
      generatedAt: '2026-12-24T12:00:00.000Z',
      period: '2026-11-24 to 2026-12-24',
      currency: 'USD',
    });
    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });
});
