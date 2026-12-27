'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Download, FileSpreadsheet, FileText, FileType, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { dashboardApi } from '../api/dashboard.api';

export function DashboardExportDialog({
  open,
  onClose,
  startDate,
  endDate,
  storeId,
}: {
  open: boolean;
  onClose: () => void;
  startDate?: string;
  endDate?: string;
  storeId?: string;
}) {
  const [busy, setBusy] = useState<'csv' | 'xlsx' | 'pdf' | null>(null);

  const handleExport = async (format: 'csv' | 'xlsx' | 'pdf') => {
    setBusy(format);
    try {
      await dashboardApi.exportReport({ format, startDate, endDate, storeId });
      toast.success(`Exported ${format.toUpperCase()} report.`);
      onClose();
    } catch {
      toast.error('Export failed. Ensure you have dashboard permissions.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-[22px] bg-white p-6 shadow-[var(--admin-shadow-modal)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-[17px] font-medium text-[var(--admin-text-primary)]">
                Export Dashboard Report
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[12.5px] text-[var(--admin-text-secondary)]">
                Downloads authorized KPIs with audit logging & formula-injection protection.
              </Dialog.Description>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close export dialog"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => handleExport('csv')}
              className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--admin-border)] p-3.5 text-left transition hover:bg-[var(--admin-surface-secondary)] disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-[var(--admin-blue)]" />
                <div>
                  <div className="text-[13.5px] font-medium">CSV Spreadsheet (.csv)</div>
                  <div className="text-[11.5px] text-[var(--admin-text-muted)]">
                    Lightweight UTF-8 table export
                  </div>
                </div>
              </div>
              <Download className="h-4 w-4 text-[var(--admin-text-muted)]" />
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => handleExport('xlsx')}
              className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--admin-border)] p-3.5 text-left transition hover:bg-[var(--admin-surface-secondary)] disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="h-5 w-5 text-[var(--admin-green)]" />
                <div>
                  <div className="text-[13.5px] font-medium">Excel Workbook (.xlsx)</div>
                  <div className="text-[11.5px] text-[var(--admin-text-muted)]">
                    Styled multi-sheet report via ExcelJS
                  </div>
                </div>
              </div>
              <Download className="h-4 w-4 text-[var(--admin-text-muted)]" />
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => handleExport('pdf')}
              className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--admin-border)] p-3.5 text-left transition hover:bg-[var(--admin-surface-secondary)] disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <FileType className="h-5 w-5 text-[var(--admin-pink)]" />
                <div>
                  <div className="text-[13.5px] font-medium">Branded PDF Report (.pdf)</div>
                  <div className="text-[11.5px] text-[var(--admin-text-muted)]">
                    Paginated executive report via PDFKit
                  </div>
                </div>
              </div>
              <Download className="h-4 w-4 text-[var(--admin-text-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                window.print();
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--admin-border)] p-3.5 text-left transition hover:bg-[var(--admin-surface-secondary)]"
            >
              <div className="flex items-center gap-3">
                <Printer className="h-5 w-5 text-[var(--admin-text-secondary)]" />
                <div>
                  <div className="text-[13.5px] font-medium">Print Dashboard</div>
                  <div className="text-[11.5px] text-[var(--admin-text-muted)]">
                    Clean browser print layout
                  </div>
                </div>
              </div>
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
