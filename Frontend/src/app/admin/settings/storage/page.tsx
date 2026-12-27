'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HardDrive, Image as ImageIcon, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { LocalMediaUploader } from '@/features/admin/media/components/LocalMediaUploader';
import { apiClient } from '@/services/api-client';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export default function StorageSettingsPage() {
  const qc = useQueryClient();
  const [cleanupPreview, setCleanupPreview] = useState<{
    expiredTempFiles: Array<{ name: string; sizeBytes: number }>;
    reclaimableBytes: number;
  } | null>(null);

  const { data: stats } = useQuery({
    queryKey: ['admin', 'media', 'storage-stats'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/media/storage-stats');
      return res.data?.data ?? res.data;
    },
  });

  const { data: assets = [] } = useQuery({
    queryKey: ['admin', 'media', 'list'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/media');
      return (res.data?.data ?? res.data) as Array<{
        id: string;
        filename: string;
        sizeBytes: number;
        width: number | null;
        height: number | null;
        publicUrl: string;
        derivatives?: { thumbnail?: string };
      }>;
    },
  });

  const runDryRun = async () => {
    const res = await apiClient.post('/admin/media/cleanup/dry-run', {});
    setCleanupPreview(res.data?.data ?? res.data);
    toast.success('Dry-run cleanup scan complete.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Local Media Storage</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Self-hosted filesystem (`Backend/storage`) · Sharp WebP pipeline · Zero cloud storage
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={runDryRun}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium hover:bg-[var(--admin-surface-hover)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Cleanup Dry Run
          </button>
          <button
            type="button"
            onClick={() => void qc.invalidateQueries({ queryKey: ['admin', 'media'] })}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          index={0}
          title="Disk Available"
          value={formatBytes(stats?.disk?.freeBytes ?? 0)}
          icon={HardDrive}
          accent="blue"
          footerLabel={`of ${formatBytes(stats?.disk?.totalBytes ?? 0)} total`}
          periodLabel="Local"
        />
        <StatCard
          index={1}
          title="Total Assets"
          value={String(stats?.assets?.total ?? 0)}
          icon={ImageIcon}
          accent="green"
          footerLabel={`${stats?.assets?.ready ?? 0} ready · ${stats?.assets?.failed ?? 0} failed`}
          periodLabel="MySQL"
        />
        <StatCard
          index={2}
          title="Originals (Private)"
          value={formatBytes(stats?.originals?.bytes ?? 0)}
          icon={ShieldCheck}
          accent="pink"
          footerLabel={`${stats?.originals?.files ?? 0} protected files`}
          periodLabel="Private"
        />
        <StatCard
          index={3}
          title="Optimized WebP"
          value={formatBytes(stats?.uploads?.bytes ?? 0)}
          icon={ImageIcon}
          accent="orange"
          footerLabel={`${stats?.uploads?.files ?? 0} derivative files`}
          periodLabel="Public"
        />
      </section>

      {cleanupPreview && (
        <div className="admin-card flex flex-wrap items-center justify-between gap-2 p-4 text-[13px]">
          <span>
            Dry-run result: <b>{cleanupPreview.expiredTempFiles.length}</b> expired temp files (
            {formatBytes(cleanupPreview.reclaimableBytes)} reclaimable)
          </span>
          <StatusBadge label="No files deleted" tone="green" />
        </div>
      )}

      <section className="admin-card space-y-3 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-medium">Upload Test Image (Local Sharp Pipeline)</h2>
          <StatusBadge label="FFmpeg: not installed on host" tone="yellow" />
        </div>
        <LocalMediaUploader
          bucket="products"
          items={[]}
          onUploaded={() => {
            void qc.invalidateQueries({ queryKey: ['admin', 'media'] });
          }}
        />
      </section>

      <section className="admin-card space-y-4 p-6">
        <h2 className="text-[16px] font-medium">Stored Media Library ({assets.length})</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
          {assets.map((a) => (
            <div key={a.id} className="overflow-hidden rounded-xl border border-[var(--admin-border)] p-1.5">
              <div className="relative aspect-square overflow-hidden rounded-lg bg-[var(--admin-surface-secondary)]">
                <Image
                  src={a.derivatives?.thumbnail ?? a.publicUrl}
                  alt={a.filename}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="mt-1 truncate text-[11px] font-medium">{a.filename}</div>
              <div className="text-[10.5px] text-[var(--admin-text-muted)]">
                {formatBytes(a.sizeBytes)} · {a.width ?? '?'}×{a.height ?? '?'}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
