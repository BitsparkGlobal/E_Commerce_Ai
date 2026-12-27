import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_NAVIGATION,
  findActiveNavigation,
  getVisibleNavigation,
  SIDEBAR_FOOTER_LINKS,
} from './navigation';
import { ADMIN_PERMISSIONS } from './permissions';

describe('Production admin navigation', () => {
  it('contains zero visible M01-M30 codes and zero Coming Soon/placeholder labels', () => {
    const codeRe = /\bM(0[1-9]|[12]\d|30)\b/;
    const bannedRe = /coming soon|under development|placeholder|mock/i;
    for (const item of ADMIN_NAVIGATION) {
      expect(item.label).not.toMatch(codeRe);
      expect(item.label).not.toMatch(bannedRe);
      for (const child of item.children) {
        expect(child.label).not.toMatch(codeRe);
        expect(child.label).not.toMatch(bannedRe);
      }
    }
  });

  it('points every visible navigation link to a real existing Next.js page.tsx', () => {
    const appDir = join(process.cwd(), 'src', 'app');
    const allHrefs = [
      ...ADMIN_NAVIGATION.map((i) => i.href),
      ...ADMIN_NAVIGATION.flatMap((i) => i.children.map((c) => c.href)),
      ...SIDEBAR_FOOTER_LINKS.map((f) => f.href),
    ];
    for (const href of allHrefs) {
      const target =
        href === '/'
          ? join(appDir, 'page.tsx')
          : join(appDir, ...href.split('/').filter(Boolean), 'page.tsx');
      expect(existsSync(target), `Missing route file for ${href}: ${target}`).toBe(true);
    }
  });

  it('resolves exact and dynamic record routes to the correct parent', () => {
    expect(findActiveNavigation('/admin/orders/all').child?.label).toBe('All Orders');
    expect(findActiveNavigation('/admin/orders/ord-123').item?.id).toBe('orders');
    expect(findActiveNavigation('/admin/products/prod-1/edit').item?.id).toBe('products');
    expect(findActiveNavigation('/admin/customers/cust-9').item?.id).toBe('customers');
    expect(findActiveNavigation('/admin/warehouses/wh-1/layout').item?.id).toBe('warehouses');
    expect(findActiveNavigation('/admin/inventory/transfers').item?.id).toBe('warehouses');
    expect(findActiveNavigation('/admin/inventory/stock').item?.id).toBe('inventory');
    expect(findActiveNavigation('/admin/aura/agents').child?.label).toBe('AI Agents');
  });

  it('filters unauthorized destinations strictly by permission', () => {
    const readOnly = getVisibleNavigation([ADMIN_PERMISSIONS.dashboardView]);
    expect(readOnly.map((i) => i.id)).toContain('dashboard');
    expect(readOnly.map((i) => i.id)).not.toContain('orders');
    expect(readOnly.map((i) => i.id)).not.toContain('inventory');
    expect(readOnly.map((i) => i.id)).not.toContain('products');
  });
});
