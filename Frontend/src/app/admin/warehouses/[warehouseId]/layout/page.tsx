'use client';

import '@xyflow/react/dist/style.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from '@xyflow/react';
import { ArrowLeft, Route, Save, Search } from 'lucide-react';
import Link from 'next/link';
import { Suspense, use, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

function WarehouseLayoutInner({ warehouseId }: { warehouseId: string }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [routeSummary, setRouteSummary] = useState<{ totalDistance: number; stops: number } | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const { data: locations = [], isLoading } = useQuery({
    queryKey: invKeys.locations(warehouseId),
    queryFn: () => inventoryEnterpriseApi.listLocations(warehouseId),
  });

  useEffect(() => {
    setNodes((prevNodes) => {
      const prevPositions = new Map(prevNodes.map((n) => [n.id, n.position]));
      const q = search.trim().toLowerCase();
      return locations.map((loc) => {
        const matched = q && loc.code.toLowerCase().includes(q);
        const pct = loc.capacityUnits > 0 ? loc.occupiedUnits / loc.capacityUnits : 0;
        const bg = loc.isBlocked
          ? '#fee2e2'
          : matched
            ? '#dbeafe'
            : pct >= 0.85
              ? '#fef3c7'
              : pct > 0
                ? '#dcfce7'
                : '#ffffff';
        const savedPos = prevPositions.get(loc.id);
        return {
          id: loc.id,
          position: savedPos ?? { x: loc.layoutX ?? 20, y: loc.layoutY ?? 20 },
          data: {
            label: (
              <div className="text-center">
                <div className="font-mono text-[10px] font-semibold">
                  {loc.zone}-{loc.aisle}-{loc.rack}-{loc.shelf}-{loc.bin}
                </div>
                <div className="text-[9px] text-neutral-500">{loc.locationType}</div>
              </div>
            ),
          },
          style: {
            width: loc.layoutW ?? 120,
            height: loc.layoutH ?? 60,
            background: bg,
            border: matched ? '2px solid #2878ff' : loc.isBlocked ? '2px solid #dc2626' : '1px solid #d4d4d8',
            borderRadius: 12,
            padding: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          },
        };
      });
    });
  }, [locations, search, setNodes]);

  const saveLayout = async () => {
    setSaving(true);
    try {
      await apiClient.post(`/admin/warehouses/${warehouseId}/layout`, {
        nodes: nodes.map((n) => ({
          id: n.id,
          layoutX: n.position.x,
          layoutY: n.position.y,
        })),
      });
      toast.success(`Saved ${nodes.length} bin coordinates to MySQL.`);
      await qc.invalidateQueries({ queryKey: invKeys.locations(warehouseId) });
    } catch {
      toast.error('Failed to save layout.');
    } finally {
      setSaving(false);
    }
  };

  const optimizeRoute = async () => {
    if (nodes.length < 2) return;
    try {
      const res = unwrap<{ totalDistance: number; stops: Array<{ id: string; step: number }> }>(
        (await apiClient.post(`/admin/warehouses/${warehouseId}/pick-route`, { locationIds: [] })).data,
      );
      const newEdges: Edge[] = [];
      for (let i = 0; i < res.stops.length - 1; i++) {
        newEdges.push({
          id: `e-${res.stops[i].id}-${res.stops[i + 1].id}`,
          source: res.stops[i].id,
          target: res.stops[i + 1].id,
          animated: true,
          style: { stroke: '#2878ff', strokeWidth: 2 },
        });
      }
      setEdges(newEdges);
      setRouteSummary({ totalDistance: res.totalDistance, stops: res.stops.length });
      toast.success(`2-opt pick route computed across ${res.stops.length} stops (${res.totalDistance} units).`);
    } catch {
      toast.error('Could not compute picking route.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <Link href="/admin/warehouses" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--admin-border)] bg-white">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-[22px] font-medium tracking-[-0.02em]">2D Warehouse Layout Designer</h1>
            <p className="text-[12px] text-[var(--admin-text-muted)]">
              Phase 4.17.6 · Drag racks/bins on @xyflow/react canvas · Saving persists coordinates without moving stock
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--admin-text-muted)]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Highlight bin code…" className="h-9 w-full rounded-full border border-[var(--admin-border)] bg-white pr-3 pl-9 text-[12px]" />
          </div>
          <button type="button" onClick={() => void optimizeRoute()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 text-[12px] font-medium">
            <Route className="h-3.5 w-3.5 text-[#2878ff]" /> 2-Opt Pick Route
          </button>
          <button type="button" disabled={saving || nodes.length === 0} onClick={() => void saveLayout()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white disabled:opacity-50">
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save Layout'}
          </button>
        </div>
      </div>

      {routeSummary && (
        <div className="flex items-center gap-2">
          <StatusBadge label={`Route: ${routeSummary.stops} stops`} tone="blue" />
          <StatusBadge label={`Total distance: ${routeSummary.totalDistance} px`} tone="green" />
        </div>
      )}

      <div className="admin-card h-[620px] overflow-hidden p-0">
        {isLoading ? (
          <div className="flex h-full items-center justify-center text-[13px] text-[var(--admin-text-muted)]">Loading floor plan…</div>
        ) : nodes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center text-[13px] text-[var(--admin-text-muted)]">
            No bin locations created for this warehouse yet.
            <Link href="/admin/warehouses" className="mt-3 rounded-full bg-[#202024] px-4 py-1.5 text-[12px] text-white">Generate Bins First</Link>
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            snapToGrid
            snapGrid={[20, 20]}
            fitView
          >
            <Background gap={20} color="#e5e7eb" />
            <MiniMap />
            <Controls />
          </ReactFlow>
        )}
      </div>
    </div>
  );
}

export default function WarehouseLayoutPage({ params }: { params: Promise<{ warehouseId: string }> }) {
  return (
    <Suspense fallback={<div className="admin-card p-10 text-center text-[13px]">Loading warehouse designer…</div>}>
      <WarehouseLayoutLoader params={params} />
    </Suspense>
  );
}

function WarehouseLayoutLoader({ params }: { params: Promise<{ warehouseId: string }> }) {
  const { warehouseId } = use(params);
  return <WarehouseLayoutInner warehouseId={warehouseId} />;
}
