'use client';

import { DollarSign, Package, ShoppingBag, Users } from 'lucide-react';
import { useState } from 'react';
import {
  DimensionalBarChart,
  SegmentedDonutChart,
  SmoothLineChart,
} from '@/components/admin/analytics/Charts';
import { MetricIcon, StatCard } from '@/components/admin/dashboard/StatCard';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { DataTable, type DataTableColumn } from '@/components/admin/data-table/DataTable';
import {
  AdvancedFilterBuilder,
  type FilterRule,
} from '@/components/admin/filters/AdvancedFilterBuilder';
import { AdminBreadcrumbs } from '@/components/admin/navigation/AdminBreadcrumbs';
import { TOTAL_CHILD_ROUTES, ADMIN_MODULES } from '@/config/admin/modules';

interface DemoRow {
  id: string;
  sku: string;
  name: string;
  category: string;
  stock: number;
  price: string;
  status: 'Active' | 'Low stock' | 'Draft';
}

const DEMO_ROWS: DemoRow[] = [
  { id: '1', sku: 'FRM-OB-01', name: 'Ivory Wool Blazer', category: 'Tailoring', stock: 42, price: '$480.00', status: 'Active' },
  { id: '2', sku: 'FRM-SB-02', name: 'Silk Drape Blouse', category: 'Essentials', stock: 8, price: '$260.00', status: 'Low stock' },
  { id: '3', sku: 'FRM-PS-03', name: 'Powder Poplin Shirt', category: 'Shirting', stock: 65, price: '$190.00', status: 'Active' },
  { id: '4', sku: 'FRM-OK-04', name: 'Oatmeal Crew Knit', category: 'Knitwear', stock: 14, price: '$310.00', status: 'Active' },
  { id: '5', sku: 'FRM-SO-05', name: 'Sand Twill Overshirt', category: 'Outerwear', stock: 0, price: '$340.00', status: 'Draft' },
];

const COLUMNS: DataTableColumn<DemoRow>[] = [
  { key: 'sku', header: 'SKU', sortable: true },
  { key: 'name', header: 'Product', sortable: true },
  { key: 'category', header: 'Category', sortable: true },
  { key: 'stock', header: 'Stock', sortable: true, align: 'right' },
  { key: 'price', header: 'Price', sortable: true, align: 'right' },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <StatusBadge
        label={row.status}
        tone={row.status === 'Active' ? 'green' : row.status === 'Low stock' ? 'orange' : 'neutral'}
      />
    ),
  },
];

export default function ComponentShowcasePage() {
  const [rules, setRules] = useState<FilterRule[]>([]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <AdminBreadcrumbs />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
              Admin Component Showcase
            </h1>
            <p className="text-[13.5px] text-[var(--admin-text-secondary)]">
              Development fixture gallery · {ADMIN_MODULES.length} modules · {TOTAL_CHILD_ROUTES}{' '}
              registered child routes
            </p>
          </div>
          <StatusBadge label="DEV FIXTURES ONLY" tone="purple" />
        </div>
      </div>

      {/* Dimensional Icons & Badges */}
      <section className="admin-card space-y-4 p-6">
        <h2 className="text-[16px] font-medium">Dimensional Icons & Status Badges</h2>
        <div className="flex flex-wrap items-center gap-3">
          <MetricIcon icon={DollarSign} accent="green" />
          <MetricIcon icon={ShoppingBag} accent="blue" />
          <MetricIcon icon={Users} accent="pink" />
          <MetricIcon icon={Package} accent="orange" />
          <MetricIcon icon={Package} accent="purple" />
          <MetricIcon icon={Package} accent="yellow" />
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge label="Completed" tone="green" />
          <StatusBadge label="In transit" tone="blue" />
          <StatusBadge label="VIP" tone="pink" />
          <StatusBadge label="Low stock" tone="orange" />
          <StatusBadge label="Pending" tone="yellow" />
          <StatusBadge label="Cancelled" tone="red" />
          <StatusBadge label="AI insight" tone="purple" />
        </div>
      </section>

      {/* Stat Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard title="Total Revenue" value="$42,680" icon={DollarSign} accent="green" trend={14} />
        <StatCard title="Total Orders" value="1,234" icon={ShoppingBag} accent="blue" trend={23} />
        <StatCard title="Total Customers" value="102" icon={Users} accent="pink" trend={-4} />
      </section>

      {/* Filter Engine + Data Table */}
      <section className="space-y-3">
        <h2 className="text-[16px] font-medium">Advanced Filter Engine & Enterprise DataTable</h2>
        <AdvancedFilterBuilder
          fields={[
            { key: 'name', label: 'Product Name' },
            { key: 'category', label: 'Category' },
            { key: 'stock', label: 'Stock' },
            { key: 'status', label: 'Status' },
          ]}
          rules={rules}
          onChange={setRules}
        />
        <DataTable
          data={DEMO_ROWS}
          columns={COLUMNS}
          searchKeys={['sku', 'name', 'category']}
          onExportCsv={() => undefined}
        />
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <DimensionalBarChart
          title="Sales by Category"
          headlineValue="70%"
          headlineLabel="Average sell-through"
          items={[
            { label: 'Outerwear', value: 205, countLabel: '205', percent: 87, color: 'pink' },
            { label: 'Knitwear', value: 106, countLabel: '106', percent: 46, color: 'blue' },
            { label: 'Tailoring', value: 168, countLabel: '168', percent: 68, color: 'green' },
          ]}
        />
        <SegmentedDonutChart
          title="Order Status"
          centerValue="426"
          centerLabel="orders"
          segments={[
            { label: 'Completed', value: 215, total: 426, color: '#10b83f' },
            { label: 'Processing', value: 68, total: 426, color: '#ff398b' },
            { label: 'Pending', value: 143, total: 426, color: '#2878ff' },
          ]}
        />
        <SmoothLineChart
          title="Revenue Trend"
          labels={['Mon', 'Tue', 'Wed', 'Thu', 'Fri']}
          primarySeriesName="Online"
          primarySeries={[30, 48, 42, 65, 72]}
          secondarySeriesName="POS"
          secondarySeries={[18, 22, 20, 32, 30]}
          primaryStatLabel="Online total"
          primaryStatValue="$24,800"
          primaryTrend={12}
          secondaryStatLabel="Retail total"
          secondaryStatValue="$8,900"
          secondaryTrend={-3}
        />
      </section>
    </div>
  );
}
