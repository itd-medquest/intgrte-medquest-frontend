import { expect, test, type Page } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';

test.beforeEach(async ({ page }) => {
  await workspaceRoutingApi(page, { role: 'viewer' });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.goto('/easyrecap/dashboard');
});

test('reveals the selected theme, supports interruption and persists', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const root = page.locator('html');
  const toggle = page.getByRole('button', { name: 'Gunakan mode gelap' });
  await toggle.click();
  await expectButtonOrigin(page);
  await expect(root).toHaveClass(/dark/);
  await page.waitForFunction(() =>
    getComputedStyle(document.documentElement, '::view-transition-new(root)').clipPath.startsWith(
      'path(',
    ),
  );

  await expect(root).not.toHaveAttribute('data-theme-reveal', '');
  await page.reload();
  const light = page.getByRole('button', { name: 'Gunakan mode terang' });
  await light.press('Enter');
  await expect(root).toHaveClass(/light/);
  await page.getByRole('button', { name: 'Gunakan mode gelap' }).click();
  await expect(root).toHaveClass(/dark/);
  await expect(root).not.toHaveAttribute('data-theme-reveal', '');
  expect(errors).toEqual([]);
});

for (const fallback of ['reduce', 'unsupported']) {
  test('instant theme switch for ' + fallback, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    if (fallback === 'reduce') await page.emulateMedia({ reducedMotion: 'reduce' });
    else
      await page.evaluate(() =>
        Object.defineProperty(document, 'startViewTransition', { value: undefined }),
      );
    await page.getByRole('button', { name: 'Gunakan mode gelap' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await page.locator('html').getAttribute('data-theme-reveal')).toBeNull();
  });
}

async function expectButtonOrigin(page: Page) {
  const root = page.locator('html');
  const origin = await root.evaluate((el) => el.style.getPropertyValue('--theme-frame-0'));
  const box = await page.getByRole('button', { name: 'Gunakan mode terang' }).boundingBox();
  expect(
    box &&
      origin.startsWith(
        `path("M${Math.round(box.x + box.width / 2)} ${Math.round(box.y + box.height / 2)}Q`,
      ),
  ).toBeTruthy();
}

test('mobile reveal starts at the center of the theme button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await page.getByRole('button', { name: 'Gunakan mode gelap' }).click();
  await expectButtonOrigin(page);
});
