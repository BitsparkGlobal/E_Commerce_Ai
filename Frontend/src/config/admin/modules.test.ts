import { describe, expect, it } from 'vitest';
import {
  ADMIN_MODULES,
  findModuleById,
  findModuleByPath,
  MODULE_GROUPS,
  TOTAL_CHILD_ROUTES,
} from './modules';

describe('30-module admin registry', () => {
  it('registers exactly 30 unique business modules across 11 groups', () => {
    expect(ADMIN_MODULES).toHaveLength(30);
    expect(MODULE_GROUPS).toHaveLength(11);
    const ids = new Set(ADMIN_MODULES.map((m) => m.id));
    expect(ids.size).toBe(30);
    expect(TOTAL_CHILD_ROUTES).toBeGreaterThan(150);
  });

  it('resolves primary and nested child routes cleanly', () => {
    expect(findModuleById('M01')?.href).toBe('/admin/dashboard');
    expect(findModuleByPath('/admin/products/create')?.child?.label).toBe('Add Product');
    expect(findModuleByPath('/admin/finance/general-ledger')?.module.id).toBe('M17');
    expect(findModuleByPath('/admin/does-not-exist')).toBeNull();
  });
});
