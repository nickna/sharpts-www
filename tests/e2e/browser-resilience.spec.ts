import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the homepage and playground work when CodeMirror cannot download', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.route('**/chunks/codemirror-editor-*.js', (route) => route.abort());
    const failure = page.waitForEvent('requestfailed', (request) =>
        request.url().includes('/chunks/codemirror-editor-')
    );
    await page.goto('/');
    await failure;

    await page.locator('#hero-installer-powershell-tab').click();
    await expect(page.locator('#getting-started-installer-powershell-tab')).toHaveAttribute('aria-selected', 'true');
    await page.locator('[data-example-tab="2"]').click();
    await expect(page.locator('[data-example-panel="2"]')).toBeVisible();

    const editor = page.locator('[data-playground-editor]');
    await expect(editor).toBeVisible();
    await expect(page.locator('[data-playground-timing]')).toBeHidden();
    const contrast = await new AxeBuilder({ page })
        .include('[data-playground-editor]')
        .withRules(['color-contrast'])
        .analyze();
    expect(contrast.violations).toEqual([]);
    await editor.fill('console.log("textarea run");');
    await editor.press('Control+Enter');
    await expect(page.locator('.playground__stdout')).toContainText('textarea run');
    expect(pageErrors).toEqual([]);
});

test('a failed preset request offers a localized retry and keeps Run available', async ({ page }) => {
    let attempts = 0;
    await page.route('**/api/presets', (route) =>
        ++attempts === 1 ? route.fulfill({ status: 503 }) : route.continue()
    );
    await page.goto('/fr');
    const select = page.locator('[data-playground-preset]');
    const retry = page.locator('[data-playground-preset-retry]');
    await expect(page.locator('[data-playground-preset-status]')).toHaveText('Préréglages indisponibles.');
    await expect(select).toBeDisabled();
    await expect(page.locator('[data-playground-run]')).toBeEnabled();
    await expect(retry).toHaveText('Réessayer');
    await retry.press('Enter');
    await expect(select).toBeEnabled();
    await expect(select).toBeFocused();
    await expect(retry).toBeHidden();
    await select.selectOption('Hello World');
    await page.locator('[data-playground-run]').click();
    await expect(page.locator('.playground__stdout')).toContainText('Hello from SharpTS');
    expect(attempts).toBe(2);
});

test('mobile menus skip hidden links and return keyboard focus on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ['/', '/conformance', '/performance', '/docs']) {
        await page.goto(route);
        const links = page.locator('[data-nav-links]');
        const toggle = page.locator('[data-nav-toggle]');
        await expect(links).toBeHidden();
        const logo = page.locator('.nav__logo');
        await expect(logo).toBeVisible();
        await logo.focus();
        await page.keyboard.press('Tab');
        await expect(toggle).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(links.locator('a').first()).toBeFocused();
        if (route === '/') {
            const language = links.locator('details.lang-selector');
            const summary = language.locator('summary');
            const firstLanguage = language.locator('a').first();
            await expect(summary).toBeVisible();
            await summary.press('Enter');
            await expect(firstLanguage).toBeVisible();
            await firstLanguage.focus();
            await expect(firstLanguage).toBeFocused();
            await page.keyboard.press('Escape');
            await expect(summary).toBeFocused();
            await expect(links).toBeVisible();
        }
        await page.keyboard.press('Escape');
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(links).toBeHidden();
    }
});

test('API search reports unavailable data and retries the same query on Enter', async ({ page }) => {
    let offline = true;
    await page.route('**/docs/api/search-index.json', (route) =>
        offline ? route.fulfill({ status: 503 }) : route.continue()
    );
    await page.goto('/docs/api/gui/button');
    const input = page.locator('[data-api-search-input]');
    await input.fill('button');
    await expect(page.locator('[data-api-search-status]')).toContainText('temporarily unavailable');
    await expect(page.locator('[data-api-search-results]')).toBeHidden();
    offline = false;
    await input.press('Enter');
    await expect(page.locator('[data-api-search-results] code').first()).toHaveText('Button');
    await expect(input).toHaveAttribute('aria-expanded', 'true');
});
