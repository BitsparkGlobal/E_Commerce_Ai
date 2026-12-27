import { describe, expect, it } from 'vitest';
import {
  DASHBOARD_WIDGET_REGISTRY,
  DEFAULT_VISIBLE_WIDGET_IDS,
  getDefaultLayoutConfig,
} from './widget-registry';

describe('DASHBOARD_WIDGET_REGISTRY', () => {
  it('registers all 25 widgets W01 through W25 with unique IDs', () => {
    expect(DASHBOARD_WIDGET_REGISTRY).toHaveLength(25);
    const ids = new Set(DASHBOARD_WIDGET_REGISTRY.map((w) => w.id));
    const codes = new Set(DASHBOARD_WIDGET_REGISTRY.map((w) => w.code));
    expect(ids.size).toBe(25);
    expect(codes.size).toBe(25);
    expect(codes.has('W01')).toBe(true);
    expect(codes.has('W25')).toBe(true);
  });

  it('provides a valid v2 default layout config covering every widget', () => {
    const config = getDefaultLayoutConfig();
    expect(config.version).toBe(2);
    expect(config.visibleWidgets.length).toBe(DEFAULT_VISIBLE_WIDGET_IDS.length);
    expect(config.widgetOrder).toHaveLength(25);
    for (const w of DASHBOARD_WIDGET_REGISTRY) {
      expect([4, 6, 8, 12]).toContain(config.widgetSpans[w.id]);
    }
  });
});
