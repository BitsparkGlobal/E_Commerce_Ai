'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Download, Maximize2, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const ReactECharts = dynamic(() => import('echarts-for-react'), { ssr: false });

export interface DimensionalBarItem {
  label: string;
  value: number;
  countLabel: string;
  percent: number;
  color: 'pink' | 'blue' | 'green';
}

const COLOR_MAP = {
  pink: { start: '#ff589f', end: '#ff2f83', stripe: 'rgba(255,255,255,0.28)' },
  blue: { start: '#4c94ff', end: '#2072ff', stripe: 'rgba(255,255,255,0.26)' },
  green: { start: '#2ed95f', end: '#10b83f', stripe: 'rgba(255,255,255,0.26)' },
} as const;

interface EChartsRefLike {
  getEchartsInstance: () => {
    getDataURL: (opts: { type: 'png'; pixelRatio: number; backgroundColor: string }) => string;
    resize: () => void;
  };
}

function downloadDataUrl(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function useContainerResize(ref: React.RefObject<HTMLDivElement | null>, chartRef: React.RefObject<EChartsRefLike | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      try {
        chartRef.current?.getEchartsInstance()?.resize();
      } catch {
        // chart not mounted yet
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, chartRef]);
}

export function DimensionalBarChart({
  title,
  headlineValue,
  headlineLabel,
  items,
}: {
  title: string;
  headlineValue: string;
  headlineLabel: string;
  items: DimensionalBarItem[];
}) {
  return (
    <div
      className="admin-card flex h-full flex-col justify-between p-[22px]"
      role="region"
      aria-label={`${title}: ${headlineValue} ${headlineLabel}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[16px] font-medium text-[var(--admin-text-primary)]">{title}</h3>
          <div className="admin-tabular mt-3 text-[34px] leading-none font-medium tracking-[-0.03em] text-[var(--admin-text-primary)]">
            {headlineValue}
          </div>
          <p className="mt-1.5 text-[12.5px] text-[var(--admin-text-muted)]">{headlineLabel}</p>
        </div>

        <div className="space-y-2.5 text-right">
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-end gap-2">
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full',
                  item.color === 'pink' && 'bg-[#ff398b]',
                  item.color === 'blue' && 'bg-[#2878ff]',
                  item.color === 'green' && 'bg-[#10b83f]',
                )}
              />
              <span className="text-[12px] text-[var(--admin-text-secondary)]">{item.label}</span>
              <span className="admin-tabular min-w-[34px] text-[13px] font-medium text-[var(--admin-text-primary)]">
                {item.percent}%
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 grid h-[176px] grid-cols-3 items-end gap-2.5">
        {items.map((item) => {
          const palette = COLOR_MAP[item.color];
          const heightPct = Math.max(28, Math.min(100, item.percent));
          return (
            <div key={item.label} className="group flex h-full flex-col justify-end">
              <div
                title={`${item.label}: ${item.countLabel} (${item.percent}%)`}
                className="relative w-full overflow-hidden rounded-[14px] border border-white/50 transition-transform duration-200 group-hover:-translate-y-1"
                style={{
                  height: `${heightPct}%`,
                  background: `linear-gradient(180deg, ${palette.start} 0%, ${palette.end} 100%)`,
                  boxShadow: `0 10px 20px -8px ${palette.end}66, inset 0 2px 3px rgba(255,255,255,0.4)`,
                }}
              >
                <span className="admin-tabular absolute top-2.5 left-2.5 rounded-full bg-white/25 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                  {item.countLabel}
                </span>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%]"
                  style={{
                    backgroundImage: `repeating-linear-gradient(-45deg, transparent 0px, transparent 5px, ${palette.stripe} 5px, ${palette.stripe} 7px)`,
                    maskImage: 'linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,1) 100%)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface DonutSegmentItem {
  label: string;
  value: number;
  total: number;
  color: string;
}

export function SegmentedDonutChart({
  title,
  centerValue,
  centerLabel,
  segments,
}: {
  title: string;
  centerValue: string;
  centerLabel: string;
  segments: DonutSegmentItem[];
}) {
  const [mode, setMode] = useState<'count' | 'percent'>('count');
  const [fullscreen, setFullscreen] = useState(false);
  const chartRef = useRef<EChartsRefLike | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  useContainerResize(containerRef, chartRef);

  const sum = useMemo(() => segments.reduce((acc, s) => acc + s.value, 0) || 1, [segments]);

  const handlePngExport = useCallback(() => {
    try {
      const url = chartRef.current?.getEchartsInstance()?.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      if (url) downloadDataUrl(url, `${title.toLowerCase().replace(/\s+/g, '-')}.png`);
    } catch {
      // ignore if chart not ready
    }
  }, [title]);

  const option = useMemo(
    () => ({
      tooltip: {
        trigger: 'item',
        backgroundColor: '#171719',
        borderWidth: 0,
        textStyle: { color: '#fff', fontSize: 12 },
        formatter: (params: { name: string; value: number; percent: number }) =>
          `${params.name}: <b>${params.value}</b> (${params.percent}%)`,
      },
      series: [
        {
          type: 'pie',
          radius: ['72%', '88%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: false,
          padAngle: 5,
          itemStyle: { borderRadius: 10 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 4 },
          data: segments.map((s) => ({
            value: s.value,
            name: s.label,
            itemStyle: { color: s.color },
          })),
        },
      ],
    }),
    [segments],
  );

  return (
    <div
      className="admin-card flex h-full flex-col justify-between p-[22px]"
      role="region"
      aria-label={`${title}: ${centerValue} ${centerLabel}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[16px] font-medium text-[var(--admin-text-primary)]">{title}</h3>
        <div className="flex items-center gap-1">
          <div className="inline-flex rounded-full bg-[var(--admin-surface-secondary)] p-0.5">
            <button
              type="button"
              onClick={() => setMode('count')}
              aria-label="Show counts"
              className={cn(
                'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[12px] font-medium transition',
                mode === 'count'
                  ? 'bg-white text-[var(--admin-text-primary)] shadow-xs'
                  : 'text-[var(--admin-text-muted)]',
              )}
            >
              Σ
            </button>
            <button
              type="button"
              onClick={() => setMode('percent')}
              aria-label="Show percentages"
              className={cn(
                'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[12px] font-medium transition',
                mode === 'percent'
                  ? 'bg-white text-[var(--admin-text-primary)] shadow-xs'
                  : 'text-[var(--admin-text-muted)]',
              )}
            >
              %
            </button>
          </div>
          <button
            type="button"
            onClick={handlePngExport}
            aria-label={`Download ${title} as PNG`}
            title="Download PNG"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            aria-label={`Expand ${title}`}
            title="Fullscreen"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div ref={containerRef} className="relative mx-auto my-2 h-[156px] w-[156px]">
        <ReactECharts
          // @ts-expect-error dynamic wrapper forwards ref at runtime
          ref={chartRef}
          option={option}
          style={{ height: '100%', width: '100%' }}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="admin-tabular text-[28px] leading-none font-medium tracking-[-0.03em] text-[var(--admin-text-primary)]">
            {centerValue}
          </span>
          <span className="mt-1 text-[11.5px] text-[var(--admin-text-muted)]">{centerLabel}</span>
        </div>
      </div>

      <div className="space-y-2.5">
        {segments.map((s) => {
          const pct = Math.round((s.value / sum) * 100);
          return (
            <div key={s.label} className="space-y-1">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[var(--admin-text-secondary)]">{s.label}</span>
                <span className="admin-tabular font-medium text-[var(--admin-text-primary)]">
                  {mode === 'count' ? `${s.value}/${s.total}` : `${pct}%`}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--admin-surface-secondary)]">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: s.color,
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, transparent 0px, transparent 4px, rgba(255,255,255,0.28) 4px, rgba(255,255,255,0.28) 6px)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <Dialog.Root open={fullscreen} onOpenChange={setFullscreen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white p-6 shadow-[var(--admin-shadow-modal)]">
            <div className="mb-4 flex items-center justify-between">
              <Dialog.Title className="text-[18px] font-medium">{title}</Dialog.Title>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                aria-label="Close fullscreen chart"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="h-[340px] w-full">
              <ReactECharts option={option} style={{ height: '100%', width: '100%' }} />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

export interface SmoothLineChartProps {
  title: string;
  labels: string[];
  primarySeriesName: string;
  primarySeries: number[];
  secondarySeriesName: string;
  secondarySeries: number[];
  primaryStatLabel: string;
  primaryStatValue: string;
  primaryTrend?: number;
  secondaryStatLabel: string;
  secondaryStatValue: string;
  secondaryTrend?: number;
  periodLabel?: string;
}

export function SmoothLineChart({
  title,
  labels,
  primarySeriesName,
  primarySeries,
  secondarySeriesName,
  secondarySeries,
  primaryStatLabel,
  primaryStatValue,
  primaryTrend,
  secondaryStatLabel,
  secondaryStatValue,
  secondaryTrend,
  periodLabel = 'Daily',
}: SmoothLineChartProps) {
  const [showPrimary, setShowPrimary] = useState(true);
  const [showSecondary, setShowSecondary] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const chartRef = useRef<EChartsRefLike | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  useContainerResize(containerRef, chartRef);

  const handlePngExport = useCallback(() => {
    try {
      const url = chartRef.current?.getEchartsInstance()?.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      if (url) downloadDataUrl(url, `${title.toLowerCase().replace(/\s+/g, '-')}.png`);
    } catch {
      // ignore if chart not ready
    }
  }, [title]);

  const option = useMemo(() => {
    const series = [];
    if (showPrimary) {
      series.push({
        name: primarySeriesName,
        type: 'line',
        smooth: 0.45,
        showSymbol: false,
        symbolSize: 8,
        data: primarySeries,
        lineStyle: { color: '#2878ff', width: 2.5 },
        itemStyle: { color: '#2878ff' },
      });
    }
    if (showSecondary) {
      series.push({
        name: secondarySeriesName,
        type: 'line',
        smooth: 0.45,
        showSymbol: false,
        symbolSize: 8,
        data: secondarySeries,
        lineStyle: { color: '#ff398b', width: 2.5 },
        itemStyle: { color: '#ff398b' },
      });
    }

    return {
      grid: { top: 20, right: 12, bottom: 26, left: 12 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#171719',
        borderWidth: 0,
        borderRadius: 10,
        padding: [8, 12],
        textStyle: { color: '#ffffff', fontSize: 12 },
        axisPointer: {
          type: 'line',
          lineStyle: { color: '#d4d8dd', width: 1, type: 'dashed' },
        },
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: labels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#737780', fontSize: 11.5, margin: 12 },
      },
      yAxis: {
        type: 'value',
        show: false,
      },
      series,
    };
  }, [labels, primarySeries, primarySeriesName, secondarySeries, secondarySeriesName, showPrimary, showSecondary]);

  return (
    <div
      className="admin-card flex h-full flex-col justify-between p-[22px]"
      role="region"
      aria-label={`${title}: ${primaryStatLabel} ${primaryStatValue}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[16px] font-medium text-[var(--admin-text-primary)]">{title}</h3>
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] px-3 py-1 text-[12px] font-medium text-[var(--admin-text-primary)]">
            {periodLabel}
          </span>
          <button
            type="button"
            onClick={handlePngExport}
            aria-label={`Download ${title} as PNG`}
            title="Download PNG"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            aria-label={`Expand ${title}`}
            title="Fullscreen"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 rounded-[14px] bg-[var(--admin-surface-secondary)]/75 p-3">
        <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrimary((v) => !v)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition',
              showPrimary ? 'bg-[#171719] text-white' : 'bg-white/60 text-[var(--admin-text-muted)] line-through',
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#2878ff]" />
            {primarySeriesName}
          </button>
          <button
            type="button"
            onClick={() => setShowSecondary((v) => !v)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium shadow-xs transition',
              showSecondary
                ? 'bg-white text-[var(--admin-text-primary)]'
                : 'bg-white/40 text-[var(--admin-text-muted)] line-through',
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff398b]" />
            {secondarySeriesName}
          </button>
        </div>
        <div ref={containerRef} className="h-[138px] w-full">
          <ReactECharts
            // @ts-expect-error dynamic wrapper forwards ref at runtime
            ref={chartRef}
            option={option}
            style={{ height: '100%', width: '100%' }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="text-[11.5px] text-[var(--admin-text-muted)]">{primaryStatLabel}</p>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="admin-tabular text-[20px] font-medium tracking-[-0.02em] text-[var(--admin-text-primary)]">
              {primaryStatValue}
            </span>
            {primaryTrend !== undefined && (
              <span className="admin-tabular text-[11.5px] font-medium text-[var(--admin-green-dark)]">
                ↑ {Math.abs(primaryTrend)}%
              </span>
            )}
          </div>
        </div>
        <div>
          <p className="text-[11.5px] text-[var(--admin-text-muted)]">{secondaryStatLabel}</p>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="admin-tabular text-[20px] font-medium tracking-[-0.02em] text-[var(--admin-text-primary)]">
              {secondaryStatValue}
            </span>
            {secondaryTrend !== undefined && (
              <span className="admin-tabular text-[11.5px] font-medium text-[var(--admin-red-dark)]">
                ↓ {Math.abs(secondaryTrend)}%
              </span>
            )}
          </div>
        </div>
      </div>

      <Dialog.Root open={fullscreen} onOpenChange={setFullscreen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-[780px] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white p-6 shadow-[var(--admin-shadow-modal)]">
            <div className="mb-4 flex items-center justify-between">
              <Dialog.Title className="text-[18px] font-medium">{title}</Dialog.Title>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                aria-label="Close fullscreen chart"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="h-[340px] w-full">
              <ReactECharts option={option} style={{ height: '100%', width: '100%' }} />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
