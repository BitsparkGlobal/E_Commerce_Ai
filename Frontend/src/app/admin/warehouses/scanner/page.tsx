'use client';

import {
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  Package,
  ScanBarcode,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { apiClient } from '@/services/api-client';

interface ScanResult {
  id: string;
  at: string;
  code: string;
  mode: string;
  kind: 'VARIANT' | 'LOCATION' | 'NOT_FOUND';
  variant?: {
    id: string;
    sku: string;
    barcode: string | null;
    title: string;
    productName: string;
    thumbnailUrl: string | null;
    sellingPrice: number;
    costPrice: number;
    isActive: boolean;
  };
  balances?: Array<{
    warehouseCode: string;
    warehouseName: string;
    onHand: number;
    reserved: number;
    available: number;
  }>;
  totalOnHand?: number;
  totalAvailable?: number;
  location?: {
    code: string;
    locationType: string;
    zone: string;
    aisle: string;
    rack: string;
    shelf: string;
    bin: string;
    capacityUnits: number;
    occupiedUnits: number;
    warehouse: { code: string; name: string };
  };
  qty: number;
}

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

export default function BarcodeScannerPage() {
  const [mode, setMode] = useState('LOOKUP');
  const [manualCode, setManualCode] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [active, setActive] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScanRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });
  const wedgeBufRef = useRef<{ text: string; lastTs: number }>({ text: '', lastTs: 0 });

  const processScan = useCallback(
    async (raw: string, source: 'MANUAL' | 'USB' | 'CAMERA') => {
      const code = raw.trim();
      if (!code) return;
      const now = Date.now();
      // Duplicate frame debounce (1.2s for camera frames)
      if (source === 'CAMERA' && lastScanRef.current.code === code && now - lastScanRef.current.ts < 1200) {
        return;
      }
      lastScanRef.current = { code, ts: now };

      setBusy(true);
      try {
        const res = unwrap<Omit<ScanResult, 'id' | 'at' | 'mode' | 'qty'>>(
          (await apiClient.get(`/admin/inventory/barcode/${encodeURIComponent(code)}`)).data,
        );
        const item: ScanResult = {
          ...res,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          at: new Date().toLocaleTimeString(),
          mode,
          qty: 1,
        };
        setActive(item);
        setHistory((prev) => [item, ...prev].slice(0, 50));
        if (item.kind === 'NOT_FOUND') {
          toast.error(`Unknown barcode/SKU: ${code}`);
        } else {
          toast.success(
            item.kind === 'VARIANT'
              ? `Scanned ${item.variant?.sku} (${item.totalAvailable ?? 0} avail)`
              : `Location ${item.location?.code}`,
          );
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate(40);
          }
        }
      } catch {
        toast.error('Lookup failed. Check session and network.');
      } finally {
        setBusy(false);
      }
    },
    [mode],
  );

  // USB / Bluetooth keyboard-wedge scanner listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const now = Date.now();
      if (now - wedgeBufRef.current.lastTs > 80) {
        wedgeBufRef.current.text = '';
      }
      wedgeBufRef.current.lastTs = now;

      if (e.key === 'Enter' && wedgeBufRef.current.text.length >= 4) {
        const scanned = wedgeBufRef.current.text;
        wedgeBufRef.current.text = '';
        void processScan(scanned, 'USB');
      } else if (e.key.length === 1) {
        wedgeBufRef.current.text += e.key;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [processScan]);

  // Camera cleanup on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const toggleCamera = async () => {
    if (cameraOn) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraOn(false);
      return;
    }
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable in this browser context. Use USB scanner or manual entry.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);

      // Native BarcodeDetector loop when supported
      const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      if (Detector && videoRef.current) {
        const detector = new Detector({
          formats: ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'qr_code'],
        });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes[0]?.rawValue) {
              void processScan(codes[0].rawValue, 'CAMERA');
            }
          } catch {}
          if (streamRef.current) requestAnimationFrame(() => void tick());
        };
        requestAnimationFrame(() => void tick());
      }
    } catch {
      setCameraError('Camera permission denied or no camera detected. Use USB scanner or manual entry.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Barcode & QR Scanner</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Phase 4.17.4 · USB keyboard-wedge, mobile camera (BarcodeDetector), manual SKU/location lookup
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge label="USB Wedge Active" tone="green" />
          <div className="w-44">
            <CustomSelect
              className="w-full"
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'LOOKUP', label: 'Product Lookup' },
                { value: 'RECEIVING', label: 'Goods Receiving' },
                { value: 'COUNT', label: 'Stock Counting' },
                { value: 'PICKING', label: 'Order Picking' },
                { value: 'TRANSFER', label: 'Stock Transfer' },
              ]}
              ariaLabel="Scan mode"
            />
          </div>
        </div>
      </div>

      <InventorySubNav />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: Camera & Manual / USB Input */}
        <section className="admin-card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[15px] font-medium">
              <ScanBarcode className="h-4 w-4 text-[#2878ff]" /> Scanner Viewport
            </h2>
            <button
              type="button"
              onClick={() => void toggleCamera()}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-3.5 text-[12px] font-medium text-white"
            >
              {cameraOn ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
              {cameraOn ? 'Stop Camera' : 'Start Camera'}
            </button>
          </div>

          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--admin-border)] bg-[#141417]">
            <video ref={videoRef} playsInline muted className={`h-full w-full object-cover ${cameraOn ? '' : 'hidden'}`} />
            {!cameraOn && (
              <div className="px-6 text-center text-[12.5px] text-white/70">
                <Keyboard className="mx-auto mb-2 h-8 w-8 opacity-60" />
                {cameraError ?? 'Camera is idle. Click Start Camera, scan with a USB/Bluetooth barcode scanner, or enter a SKU/location below.'}
              </div>
            )}
            {cameraOn && (
              <div className="pointer-events-none absolute inset-x-10 inset-y-8 rounded-xl border-2 border-[#10b83f]/80" />
            )}
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
              <input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    void processScan(manualCode, 'MANUAL');
                    setManualCode('');
                  }
                }}
                placeholder="Enter SKU, barcode, or location code (e.g. FRM-FTW-020-BLK-L)"
                className="h-10 w-full rounded-full border border-[var(--admin-border)] px-4 pl-10 font-mono text-[12.5px] outline-none focus:border-[#202024]"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void processScan(manualCode, 'MANUAL');
                setManualCode('');
              }}
              className="h-10 cursor-pointer rounded-full bg-[#202024] px-5 text-[12.5px] font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Scanning…' : 'Lookup'}
            </button>
          </div>
        </section>

        {/* Right: Active Scan Result */}
        <section className="admin-card p-5">
          <h2 className="mb-3 text-[15px] font-medium">Scanned Item Details</h2>
          {!active ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl bg-[var(--admin-surface-secondary)] p-6 text-center text-[13px] text-[var(--admin-text-muted)]">
              <Package className="mb-2 h-7 w-7 opacity-50" />
              Waiting for first scan…
            </div>
          ) : active.kind === 'NOT_FOUND' ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-[#dc2626]/30 bg-[#dc2626]/5 p-6 text-center">
              <XCircle className="mb-2 h-8 w-8 text-[#dc2626]" />
              <div className="font-mono text-[14px] font-semibold text-[#dc2626]">{active.code}</div>
              <p className="mt-1 text-[12.5px] text-[var(--admin-text-secondary)]">
                No matching SKU, barcode, or warehouse location found in your organization.
              </p>
            </div>
          ) : active.kind === 'LOCATION' && active.location ? (
            <div className="space-y-3 rounded-2xl border border-[#10b83f]/30 bg-[#10b83f]/5 p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[16px] font-semibold">{active.location.code}</span>
                <StatusBadge label="VALID LOCATION" tone="green" />
              </div>
              <div className="text-[13px] text-[var(--admin-text-secondary)]">
                {active.location.warehouse.name} ({active.location.warehouse.code}) · {active.location.locationType}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-[12px]">
                <div className="rounded-xl bg-white p-2">Zone <b>{active.location.zone}</b></div>
                <div className="rounded-xl bg-white p-2">Aisle <b>{active.location.aisle}</b></div>
                <div className="rounded-xl bg-white p-2">Rack <b>{active.location.rack}</b></div>
              </div>
            </div>
          ) : (
            active.variant && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  {active.variant.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={active.variant.thumbnailUrl} alt={active.variant.productName} className="h-20 w-20 rounded-xl border border-[var(--admin-border)] object-cover" />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-[var(--admin-surface-secondary)]">
                      <Package className="h-6 w-6 opacity-40" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[15px] font-semibold">{active.variant.productName}</span>
                      <StatusBadge label="VALID" tone="green" />
                    </div>
                    <div className="font-mono text-[12px] text-[var(--admin-text-muted)]">{active.variant.sku} · {active.variant.title}</div>
                    <div className="mt-1 text-[13px] font-medium">
                      PKR {active.variant.sellingPrice.toLocaleString()} · <span className="text-[var(--admin-text-muted)]">Cost: PKR {active.variant.costPrice.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-3">
                    <div className="text-[11px] text-[var(--admin-text-muted)]">Total On-Hand</div>
                    <div className="admin-tabular text-[18px] font-semibold">{active.totalOnHand ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-[#10b83f]/10 p-3">
                    <div className="text-[11px] text-[#0c8f30]">Available to Sell</div>
                    <div className="admin-tabular text-[18px] font-semibold text-[#0c8f30]">{active.totalAvailable ?? 0}</div>
                  </div>
                </div>
                <div className="space-y-1.5 text-[12px]">
                  {(active.balances ?? []).map((b) => (
                    <div key={b.warehouseCode} className="flex justify-between rounded-lg border border-[var(--admin-border)] px-3 py-2">
                      <span className="font-mono font-medium">{b.warehouseCode} · {b.warehouseName}</span>
                      <span className="admin-tabular">On-Hand {b.onHand} · Avail <b>{b.available}</b></span>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </section>
      </div>

      {/* Scan History */}
      <section className="admin-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-medium">Session Scan History ({history.length})</h2>
          {history.length > 0 && (
            <button type="button" onClick={() => setHistory([])} className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-[var(--admin-text-muted)] hover:text-[#dc2626]">
              <Trash2 className="h-3.5 w-3.5" /> Clear history
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="py-4 text-center text-[12.5px] text-[var(--admin-text-muted)]">No scans recorded in this session yet.</p>
        ) : (
          <div className="divide-y divide-[var(--admin-divider)] text-[12.5px]">
            {history.map((h) => (
              <div key={h.id} onClick={() => setActive(h)} className="flex cursor-pointer items-center justify-between gap-2 py-2 hover:bg-[var(--admin-surface-secondary)]/50">
                <div className="flex items-center gap-2">
                  {h.kind === 'NOT_FOUND' ? <XCircle className="h-4 w-4 text-[#dc2626]" /> : <CheckCircle2 className="h-4 w-4 text-[#10b83f]" />}
                  <span className="font-mono font-medium">{h.code}</span>
                  <span className="text-[var(--admin-text-muted)]">{h.variant?.productName ?? h.location?.locationType ?? 'Not found'}</span>
                </div>
                <div className="flex items-center gap-2 text-[11.5px] text-[var(--admin-text-muted)]">
                  <span>{h.mode}</span>
                  <span className="admin-tabular">{h.at}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
