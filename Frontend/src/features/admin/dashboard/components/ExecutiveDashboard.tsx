'use client';

import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Download,
  EyeOff,
  GripVertical,
  LayoutGrid,
  Monitor,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Undo2,
} from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { QuickActions } from '@/components/admin/navigation/QuickActions';
import { CustomSelect } from '@/components/ui/custom-select';
import { cn } from '@/lib/utils';
import {
  DATE_RANGE_PRESETS,
  DEFAULT_TIMEZONE,
  type DateRangePresetKey,
} from '../config/date-ranges';
import { WIDGET_REGISTRY_MAP, getDefaultLayoutConfig } from '../config/widget-registry';
import { DASHBOARD_TEMPLATES, calculateColumnWidth } from '../utilities/grid-engine';
import type {
  DashboardDataSnapshot,
  DashboardLayoutConfig,
  WidgetHeight,
  WidgetSpan,
} from '../types/dashboard.types';
import { DashboardCustomizationDrawer } from './DashboardCustomizationDrawer';
import { DashboardExportDialog } from './DashboardExportDialog';
import { DashboardWidgetRenderer } from './DashboardWidgetRenderer';
import { RealtimeConnectionStatus } from './RealtimeConnectionStatus';
import type { RealtimeStatus } from '../hooks/useDashboardRealtime';

const SPAN_CLASS: Record<WidgetSpan, string> = {
  4: 'md:col-span-6 xl:col-span-4',
  6: 'md:col-span-6 xl:col-span-6',
  8: 'md:col-span-12 xl:col-span-8',
  12: 'md:col-span-12 xl:col-span-12',
};

const SPAN_PRESETS: Array<{ span: WidgetSpan; label: string }> = [
  { span: 4, label: 'Compact' },
  { span: 6, label: 'Medium' },
  { span: 8, label: 'Wide' },
  { span: 12, label: 'Full' },
];

const HEIGHT_MIN_PX: Record<WidgetHeight, number> = {
  compact: 0,
  standard: 220,
  tall: 360,
};

const SNAP_SPANS: WidgetSpan[] = [4, 6, 8, 12];

function snapSpan(rawCols: number): WidgetSpan {
  return SNAP_SPANS.reduce((best, s) =>
    Math.abs(s - rawCols) < Math.abs(best - rawCols) ? s : best,
  );
}

function SortableWidgetTile({
  id,
  span,
  height,
  editing,
  canMoveUp,
  canMoveDown,
  getGridWidth,
  onResize,
  onResizeHeight,
  onMove,
  onHide,
  children,
}: {
  id: string;
  span: WidgetSpan;
  height: WidgetHeight;
  editing: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  getGridWidth: () => number;
  onResize: (id: string, span: WidgetSpan) => void;
  onResizeHeight: (id: string, h: WidgetHeight) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onHide: (id: string) => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !editing,
  });
  const [resizingPreview, setResizingPreview] = useState<string | null>(null);
  const def = WIDGET_REGISTRY_MAP.get(id);

  const startPointerResize = (e: React.PointerEvent, axis: 'x' | 'y' | 'xy') => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const colW = calculateColumnWidth(Math.max(getGridWidth(), 320), 12, 16);
    const startSpan = span;
    const startH = HEIGHT_MIN_PX[height];

    const onMoveEvt = (mv: PointerEvent) => {
      if (axis === 'x' || axis === 'xy') {
        const deltaCols = (mv.clientX - startX) / Math.max(colW + 16, 24);
        const nextS = snapSpan(Math.max(4, Math.min(12, startSpan + deltaCols)));
        setResizingPreview(
          axis === 'xy'
            ? `${SPAN_PRESETS.find((p) => p.span === nextS)?.label ?? 'Wide'}`
            : `${SPAN_PRESETS.find((p) => p.span === nextS)?.label ?? 'Wide'}`,
        );
        if (nextS !== span) onResize(id, nextS);
      }
      if (axis === 'y' || axis === 'xy') {
        const nextPx = startH + (mv.clientY - startY);
        const nextH: WidgetHeight = nextPx >= 310 ? 'tall' : nextPx >= 140 ? 'standard' : 'compact';
        if (nextH !== height) onResizeHeight(id, nextH);
      }
    };
    const onUp = () => {
      setResizingPreview(null);
      window.removeEventListener('pointermove', onMoveEvt);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMoveEvt);
    window.addEventListener('pointerup', onUp);
  };

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    minHeight: HEIGHT_MIN_PX[height] || undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-widget-id={id}
      className={cn(
        'col-span-12 flex min-w-0 flex-col',
        SPAN_CLASS[span],
        editing && 'relative rounded-[22px] ring-1 ring-dashed ring-[#202024]/30',
        isDragging && 'z-30 opacity-90 shadow-2xl',
      )}
    >
      {editing && (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 rounded-t-[18px] bg-[#202024] px-3 py-2 text-[11.5px] text-white">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={`Drag ${def?.title ?? 'widget'}`}
              className="inline-flex min-h-[28px] cursor-grab items-center gap-1.5 font-medium active:cursor-grabbing"
              {...attributes}
              {...listeners}
            >
              <GripVertical className="h-3.5 w-3.5 shrink-0 opacity-80" />
              <span className="truncate">{def?.title ?? 'Widget'}</span>
            </button>
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={() => onMove(id, -1)}
              aria-label={`Move ${def?.title ?? 'widget'} earlier`}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={() => onMove(id, 1)}
              aria-label={`Move ${def?.title ?? 'widget'} later`}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {SPAN_PRESETS.map((opt) => (
              <button
                key={opt.span}
                type="button"
                onClick={() => onResize(id, opt.span)}
                aria-label={`Set ${def?.title ?? 'widget'} size to ${opt.label}`}
                aria-pressed={span === opt.span}
                className={cn(
                  'min-h-[28px] cursor-pointer rounded-full px-2.5 text-[11px] font-medium transition',
                  span === opt.span
                    ? 'bg-white text-[#202024]'
                    : 'bg-white/15 text-white hover:bg-white/25',
                )}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onHide(id)}
              aria-label={`Hide ${def?.title ?? 'widget'}`}
              title="Hide widget"
              className="ml-0.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/15 transition hover:bg-red-500"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      <div className="min-h-0 flex-1">{children}</div>
      {editing && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={`Resize ${def?.title ?? 'widget'} width`}
            onPointerDown={(e) => startPointerResize(e, 'x')}
            className="absolute top-12 right-0 bottom-5 z-20 hidden w-2.5 cursor-ew-resize rounded-l hover:bg-[#202024]/20 xl:block"
          />
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label={`Resize ${def?.title ?? 'widget'} height`}
            onPointerDown={(e) => startPointerResize(e, 'y')}
            className="absolute right-5 bottom-0 left-5 z-20 h-2 cursor-ns-resize rounded-t hover:bg-[#202024]/20"
          />
          <div
            aria-label={`Resize ${def?.title ?? 'widget'} corner`}
            onPointerDown={(e) => startPointerResize(e, 'xy')}
            title="Drag corner to resize"
            className="absolute right-1 bottom-1 z-20 flex h-4 w-4 cursor-nwse-resize items-end justify-end rounded-br-xl text-[#202024]/50 hover:text-[#202024]"
          >
            <span className="h-2.5 w-2.5 border-r-2 border-b-2 border-current" />
          </div>
          {resizingPreview && (
            <span className="pointer-events-none absolute right-6 bottom-2 z-30 rounded-full bg-[#202024] px-2 py-0.5 text-[10px] font-medium text-white">
              {resizingPreview}
            </span>
          )}
        </>
      )}
    </div>
  );
}

export function ExecutiveDashboard({
  snapshot,
  isLoading,
  isFetching,
  preset,
  onPresetChange,
  onRefresh,
  realtimeStatus,
  permissions,
  initialLayout,
  onSaveLayout,
  onResetLayout,
  storeId,
  startDate,
  endDate,
}: {
  snapshot: DashboardDataSnapshot;
  isLoading?: boolean;
  isFetching?: boolean;
  preset: DateRangePresetKey;
  onPresetChange: (next: DateRangePresetKey) => void;
  onRefresh?: () => void;
  realtimeStatus?: RealtimeStatus;
  permissions: string[];
  initialLayout?: Partial<DashboardLayoutConfig>;
  onSaveLayout?: (layout: DashboardLayoutConfig) => Promise<void>;
  onResetLayout?: () => Promise<void>;
  storeId?: string;
  startDate?: string;
  endDate?: string;
}) {
  const defaultLayout = useMemo(() => getDefaultLayoutConfig(), []);

  const mergedInitial = useMemo<DashboardLayoutConfig>(
    () => ({
      version: 2,
      visibleWidgets: initialLayout?.visibleWidgets?.length
        ? initialLayout.visibleWidgets.filter((id) => WIDGET_REGISTRY_MAP.has(id))
        : defaultLayout.visibleWidgets,
      widgetOrder: initialLayout?.widgetOrder?.length
        ? initialLayout.widgetOrder.filter((id) => WIDGET_REGISTRY_MAP.has(id))
        : defaultLayout.widgetOrder,
      widgetSpans: { ...defaultLayout.widgetSpans, ...(initialLayout?.widgetSpans ?? {}) },
      widgetHeights: { ...defaultLayout.widgetHeights, ...(initialLayout?.widgetHeights ?? {}) },
      defaultDateRange: initialLayout?.defaultDateRange ?? preset,
    }),
    [initialLayout, defaultLayout, preset],
  );

  const [editing, setEditing] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>(
    'desktop',
  );
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<DashboardLayoutConfig[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const gridRef = useRef<HTMLElement>(null);

  const draft = historyIdx >= 0 ? (history[historyIdx] ?? null) : null;
  const activeLayout = draft ?? mergedInitial;
  const hasUnsavedChanges = draft !== null;
  const canUndo = historyIdx >= 0;
  const canRedo = history.length > 0 && historyIdx < history.length - 1;

  const commitDraft = useCallback(
    (next: DashboardLayoutConfig) => {
      setHistory((prev) => {
        const sliced = historyIdx >= 0 ? prev.slice(0, historyIdx + 1) : [];
        return [...sliced, next].slice(-25);
      });
      setHistoryIdx((prev) => Math.min(prev + 1, 24));
    },
    [historyIdx],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    setHistoryIdx(-1);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const orderedVisibleIds = useMemo(() => {
    const visibleSet = new Set(activeLayout.visibleWidgets);
    const inOrder = activeLayout.widgetOrder.filter(
      (id) => visibleSet.has(id) && WIDGET_REGISTRY_MAP.has(id),
    );
    const missing = activeLayout.visibleWidgets.filter(
      (id) => !inOrder.includes(id) && WIDGET_REGISTRY_MAP.has(id),
    );
    return [...inOrder, ...missing];
  }, [activeLayout]);

  const ensureDraft = useCallback(() => draft ?? mergedInitial, [draft, mergedInitial]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const base = ensureDraft();
    const oldIndex = orderedVisibleIds.indexOf(String(active.id));
    const newIndex = orderedVisibleIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    const reorderedVisible = arrayMove(orderedVisibleIds, oldIndex, newIndex);
    const hidden = base.widgetOrder.filter((id) => !reorderedVisible.includes(id));
    commitDraft({ ...base, widgetOrder: [...reorderedVisible, ...hidden] });
  };

  const handleResize = (id: string, span: WidgetSpan) => {
    const base = ensureDraft();
    commitDraft({
      ...base,
      widgetSpans: { ...base.widgetSpans, [id]: span },
    });
  };

  const handleResizeHeight = (id: string, h: WidgetHeight) => {
    const base = ensureDraft();
    commitDraft({
      ...base,
      widgetHeights: { ...base.widgetHeights, [id]: h },
    });
  };

  const handleMove = (id: string, dir: -1 | 1) => {
    const base = ensureDraft();
    const idx = orderedVisibleIds.indexOf(id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= orderedVisibleIds.length) return;
    const reorderedVisible = arrayMove(orderedVisibleIds, idx, nextIdx);
    const hidden = base.widgetOrder.filter((w) => !reorderedVisible.includes(w));
    commitDraft({ ...base, widgetOrder: [...reorderedVisible, ...hidden] });
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = DASHBOARD_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const base = ensureDraft();
    const valid = tpl.visibleWidgets.filter((id) => WIDGET_REGISTRY_MAP.has(id));
    const rest = base.widgetOrder.filter((id) => !valid.includes(id));
    commitDraft({
      ...base,
      visibleWidgets: valid,
      widgetOrder: [...valid, ...rest],
      widgetSpans: { ...base.widgetSpans, ...tpl.spans },
    });
    toast.success(`Applied "${tpl.name}" template.`);
  };

  const handleToggleWidget = (id: string) => {
    const base = ensureDraft();
    const exists = base.visibleWidgets.includes(id);
    const nextVisible = exists
      ? base.visibleWidgets.filter((w) => w !== id)
      : [...base.visibleWidgets, id];
    const nextOrder = base.widgetOrder.includes(id) ? base.widgetOrder : [...base.widgetOrder, id];
    commitDraft({ ...base, visibleWidgets: nextVisible, widgetOrder: nextOrder });
  };

  const handleSave = async () => {
    if (!draft) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      if (onSaveLayout) {
        await onSaveLayout(draft);
      }
      toast.success('Dashboard layout saved.');
      clearHistory();
      setEditing(false);
    } catch {
      toast.error('Unable to save dashboard layout.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      if (onResetLayout) {
        await onResetLayout();
      }
      clearHistory();
      toast.success('Dashboard layout reset to default.');
    } catch {
      toast.error('Unable to reset layout.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Unified Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[clamp(1.5rem,1.3rem+0.7vw,1.9rem)] leading-tight font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
              Dashboard
            </h1>
            {snapshot.mode === 'preview' ? (
              <StatusBadge label="Sample Data" tone="purple" />
            ) : (
              realtimeStatus && <RealtimeConnectionStatus status={realtimeStatus} />
            )}
            {hasUnsavedChanges && <StatusBadge label="Unsaved changes" tone="yellow" />}
          </div>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Business performance overview · {DEFAULT_TIMEZONE}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            ariaLabel="Select date range"
            variant="pill"
            leadingIcon={
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--admin-text-secondary)]" />
            }
            value={preset}
            onChange={(val) => onPresetChange(val as DateRangePresetKey)}
            options={DATE_RANGE_PRESETS.map((p) => ({ value: p.key, label: p.label }))}
            menuAlign="right"
            className="min-w-[156px]"
          />

          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-label={editing ? 'Exit customize mode' : 'Customize dashboard'}
            title="Customize layout"
            className={cn(
              'inline-flex h-[42px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-medium shadow-[var(--admin-shadow-card)] transition',
              editing
                ? 'border-[#202024] bg-[#202024] text-white'
                : 'border-[var(--admin-border)] bg-white text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-hover)]',
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Customize</span>
          </button>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh dashboard"
              title="Refresh metrics"
              className="flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] bg-white text-[var(--admin-text-primary)] shadow-[var(--admin-shadow-card)] transition hover:bg-[var(--admin-surface-hover)]"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            aria-label="Export report"
            title="Export CSV / XLSX / PDF / Print"
            className="flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] bg-white text-[var(--admin-text-primary)] shadow-[var(--admin-shadow-card)] transition hover:bg-[var(--admin-surface-hover)]"
          >
            <Download className="h-4 w-4" />
          </button>

          <QuickActions permissions={permissions} label="Create" />
        </div>
      </div>

      {/* Sticky Compact Customization Toolbar */}
      {editing && (
        <div className="sticky top-[82px] z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#202024]/15 bg-white/95 px-4 py-2.5 shadow-[var(--admin-shadow-card)] backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--admin-text-secondary)]">
            <span className="font-medium text-[var(--admin-text-primary)]">Customize Layout</span>
            <CustomSelect
              ariaLabel="Apply layout template"
              variant="pill"
              value=""
              placeholder="Templates"
              onChange={(val) => handleApplyTemplate(val)}
              options={DASHBOARD_TEMPLATES.map((t) => ({ value: t.id, label: t.name }))}
              className="min-w-[138px]"
            />
            <div className="hidden items-center gap-0.5 rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] p-0.5 md:inline-flex">
              {(
                [
                  { key: 'desktop', icon: Monitor, label: 'Desktop preview' },
                  { key: 'tablet', icon: Tablet, label: 'Tablet preview' },
                  { key: 'mobile', icon: Smartphone, label: 'Mobile preview' },
                ] as const
              ).map((vp) => {
                const VpIcon = vp.icon;
                return (
                  <button
                    key={vp.key}
                    type="button"
                    aria-label={vp.label}
                    onClick={() => setPreviewViewport(vp.key)}
                    className={cn(
                      'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition',
                      previewViewport === vp.key
                        ? 'bg-[#202024] text-white'
                        : 'text-[var(--admin-text-secondary)] hover:text-[var(--admin-text-primary)]',
                    )}
                  >
                    <VpIcon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3 text-[12px] font-medium hover:bg-[var(--admin-surface-secondary)]"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Add Widget
            </button>
            <button
              type="button"
              onClick={() => setHistoryIdx((i) => Math.max(i - 1, -1))}
              disabled={!canUndo}
              aria-label="Undo layout change"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[var(--admin-border)] px-2.5 text-[12px] font-medium disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              onClick={() => setHistoryIdx((i) => Math.min(i + 1, history.length - 1))}
              disabled={!canRedo}
              aria-label="Redo layout change"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[var(--admin-border)] px-2.5 text-[12px] font-medium disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Redo</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[var(--admin-border)] px-2.5 text-[12px] font-medium hover:text-[var(--admin-red-dark)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearHistory();
                setEditing(false);
              }}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[12px] font-medium text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-3.5 text-[12px] font-medium text-white hover:bg-[#101012] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving…' : 'Save Layout'}
            </button>
          </div>
        </div>
      )}

      {/* Sortable 12-Column Responsive Widget Grid */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={orderedVisibleIds} strategy={rectSortingStrategy}>
          <section
            ref={gridRef}
            className={cn(
              'mx-auto grid grid-cols-12 gap-4 transition-all duration-200',
              editing && previewViewport === 'tablet' && 'max-w-[780px]',
              editing && previewViewport === 'mobile' && 'max-w-[390px]',
            )}
          >
            {orderedVisibleIds.map((id, idx) => {
              const def = WIDGET_REGISTRY_MAP.get(id);
              const span = (activeLayout.widgetSpans[id] ?? def?.defaultSpan ?? 4) as WidgetSpan;
              const h = (activeLayout.widgetHeights[id] ??
                def?.defaultHeight ??
                'standard') as WidgetHeight;
              return (
                <SortableWidgetTile
                  key={id}
                  id={id}
                  span={span}
                  height={h}
                  editing={editing}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < orderedVisibleIds.length - 1}
                  getGridWidth={() => gridRef.current?.clientWidth ?? 1200}
                  onResize={handleResize}
                  onResizeHeight={handleResizeHeight}
                  onMove={handleMove}
                  onHide={handleToggleWidget}
                >
                  <DashboardWidgetRenderer
                    widgetId={id}
                    snapshot={snapshot}
                    isLoading={isLoading}
                    onRequestExport={() => setExportOpen(true)}
                  />
                </SortableWidgetTile>
              );
            })}
          </section>
        </SortableContext>
      </DndContext>

      <DashboardCustomizationDrawer
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        visibleWidgets={activeLayout.visibleWidgets}
        onToggleWidget={handleToggleWidget}
        mode={snapshot.mode}
      />

      <DashboardExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        startDate={startDate}
        endDate={endDate}
        storeId={storeId}
      />
    </div>
  );
}
