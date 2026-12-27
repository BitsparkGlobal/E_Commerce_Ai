import { expect, test } from '@playwright/test';

const ALL_30_ROUTES = [
  '/admin/dashboard',
  '/admin/products',
  '/admin/variants',
  '/admin/collections',
  '/admin/inventory',
  '/admin/warehouses',
  '/admin/orders',
  '/admin/shipping',
  '/admin/returns',
  '/admin/customers',
  '/admin/reviews',
  '/admin/loyalty',
  '/admin/support',
  '/admin/suppliers',
  '/admin/purchases',
  '/admin/manufacturing',
  '/admin/pricing',
  '/admin/promotions',
  '/admin/marketing',
  '/admin/finance',
  '/admin/payments',
  '/admin/website',
  '/admin/pos',
  '/admin/analytics',
  '/admin/ai',
  '/admin/employees',
  '/admin/notifications',
  '/admin/integrations',
  '/admin/security',
  '/admin/settings',
];

const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1536, height: 864 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
];

async function loginAsAdmin(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill('admin@forme.local');
  await page.locator('input[type="password"]').fill('FormeAdmin_2026!SecurePass');
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/admin/, { timeout: 15000 });
}

test.describe('Phase 2.10 Full Verification Suite', () => {
  test.setTimeout(120_000);

  test('authenticated dashboard screenshots, customization persistence & 13-viewport sweep', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsAdmin(page);
    await page.goto('/admin/dashboard');
    await expect(page.getByRole('heading', { name: 'E-commerce Overview' })).toBeVisible();
    await page.waitForTimeout(800);
    await page.screenshot({
      path: 'test-results/screenshots/dashboard-live-1440.png',
      fullPage: true,
    });

    // Customize -> resize -> add W25 -> Save -> Reload -> verify -> Reset
    await page.getByRole('button', { name: 'Customize dashboard' }).click();
    await expect(page.getByText('Edit Mode')).toBeVisible();
    await page.getByRole('button', { name: /Set Total Revenue width to 6 columns/i }).click();
    await page.getByRole('button', { name: /Widget Library \(25\)/i }).click();
    await page.getByRole('button', { name: 'Add AI Business Insights' }).click();
    await page.getByRole('button', { name: 'Close widget library' }).click();
    await page.getByRole('button', { name: 'Save Layout' }).click();
    await expect(page.getByText('Dashboard layout saved.')).toBeVisible();

    await page.reload();
    await expect(page.locator('[data-widget-id="widget_ai_insights"]')).toBeVisible();

    // Reset layout cleanly
    await page.getByRole('button', { name: 'Customize dashboard' }).click();
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByText('Dashboard layout reset to default.')).toBeVisible();

    // Dev preview screenshots + 13-viewport overflow check
    await page.goto('/admin/dev/dashboard-preview');
    await expect(page.getByRole('heading', { name: 'E-commerce Overview' })).toBeVisible();
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: 'test-results/screenshots/dashboard-preview-1440.png',
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Customize dashboard' }).click();
    await page.screenshot({
      path: 'test-results/screenshots/dashboard-preview-customize-1440.png',
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Cancel' }).click();

    const overflows: string[] = [];
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      if (hasOverflow) overflows.push(`${vp.width}x${vp.height}`);
      if (vp.width === 768) {
        await page.screenshot({
          path: 'test-results/screenshots/dashboard-preview-tablet-768.png',
          fullPage: true,
        });
      }
      if (vp.width === 390) {
        await page.screenshot({
          path: 'test-results/screenshots/dashboard-preview-mobile-390.png',
          fullPage: true,
        });
      }
      if (vp.width === 2560) {
        await page.screenshot({
          path: 'test-results/screenshots/dashboard-preview-wide-2560.png',
          fullPage: true,
        });
      }
    }

    expect(overflows, `Horizontal overflow at: ${overflows.join(', ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('all 30 admin module routes resolve without 404 or 500', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await loginAsAdmin(page);

    const broken: string[] = [];
    for (const route of ALL_30_ROUTES) {
      const resp = await page.goto(route);
      const status = resp?.status() ?? 0;
      const bodyText = await page.locator('body').innerText();
      if (status >= 400 || /This page could not be found/i.test(bodyText)) {
        broken.push(`${route} (status=${status})`);
      }
    }

    expect(broken, `Broken routes: ${broken.join(', ')}`).toEqual([]);
  });
});
