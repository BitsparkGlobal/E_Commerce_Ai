'use client';

import { UploadCloud, X } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { apiClient } from '@/services/api-client';

export interface UploadedMediaItem {
  id: string;
  filename: string;
  publicUrl: string;
  derivatives?: {
    thumbnail?: string;
    small?: string;
    medium?: string;
    large?: string;
    zoom?: string;
  };
  deduplicated?: boolean;
}

export function LocalMediaUploader({
  bucket = 'products',
  productId,
  items,
  onUploaded,
  onRemove,
}: {
  bucket?: string;
  productId?: string;
  items: UploadedMediaItem[];
  onUploaded: (item: UploadedMediaItem) => void;
  onRemove?: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await apiClient.post('/admin/media/upload', fd, {
          params: { bucket, productId },
          headers: { 'Content-Type': undefined },
        });
        const payload = res.data?.data ?? res.data;
        const asset = payload.asset;
        onUploaded({
          id: asset.id,
          filename: asset.filename,
          publicUrl: asset.publicUrl,
          derivatives: asset.derivatives,
          deduplicated: payload.deduplicated,
        });
        if (payload.deduplicated) {
          toast.info(`Reused existing identical image: ${asset.filename}`);
        } else {
          toast.success(`Uploaded & optimized ${asset.filename} (5 WebP sizes)`);
        }
      }
    } catch {
      toast.error('Upload failed. Ensure file is JPG, PNG, WebP, or AVIF (<=15 MB).');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFiles(e.dataTransfer.files);
        }}
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--admin-border)] bg-[var(--admin-surface-secondary)]/45 px-4 py-7 text-center transition hover:border-[#202024]/40 hover:bg-[var(--admin-surface-secondary)]"
      >
        <UploadCloud className="h-7 w-7 text-[var(--admin-text-muted)]" />
        <p className="mt-2 text-[13px] font-medium text-[var(--admin-text-primary)]">
          {uploading ? 'Streaming & generating Sharp WebP derivatives…' : 'Drop images here or click to upload'}
        </p>
        <p className="mt-0.5 text-[11.5px] text-[var(--admin-text-muted)]">
          Local filesystem storage · Auto-generates 150px, 320px, 600px, 1200px & 2000px WebP
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="group relative overflow-hidden rounded-xl border border-[var(--admin-border)] bg-white p-1.5"
            >
              <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[var(--admin-surface-secondary)]">
                <Image
                  src={item.derivatives?.small ?? item.publicUrl}
                  alt={item.filename}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                <span className="truncate text-[11px] font-medium">{item.filename}</span>
                {idx === 0 && <StatusBadge label="Main" tone="green" />}
              </div>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label="Remove image"
                  className="absolute top-2.5 right-2.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
