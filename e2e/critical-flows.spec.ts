import { test, expect } from '@playwright/test';
import { mobileCheck } from './utils/device';

test.describe('Critical User Flows', () => {
  test('find Parañaque with or without ñ', async ({ page }) => {
    await page.goto('/government/local/national-capital-region');
    const search = page.getByPlaceholder(
      'Search cities, municipalities, or officials'
    );
    for (const query of ['Paranaque', 'Parañaque']) {
      await search.fill(query);
      await expect(
        page.getByRole('heading', { name: /parañaque/i })
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: /makati/i })).toHaveCount(
        0
      );
    }
  });

  test('National ID quick link should work', async ({ page }) => {
    await page.goto('/');

    const link = page
      .locator('main')
      .getByRole('link', { name: 'National ID', exact: true });

    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', /subcategory=id/);
  });

  test('search for government services', async ({ page }) => {
    await page.goto('/services');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Government services' })
    ).toBeVisible();

    const searchBox = page.getByRole('textbox', {
      name: 'Search government services',
    });

    await searchBox.fill('passport');
    await searchBox.press('Enter');

    const results = page.locator('#services-results ul[role="list"] > li');
    await expect(results.first()).toContainText(/passport/i);
  });

  test('language switcher should work', async ({ page }) => {
    const isMobile = await mobileCheck();
    await page.goto('/');

    if (isMobile) {
      await page.getByRole('button', { name: 'Toggle menu' }).click();
    }

    // Find language switcher
    const languageSwitcher = page.getByRole('combobox').first();
    await expect(languageSwitcher).toBeVisible();

    // Click language switcher
    await languageSwitcher.click();
    await languageSwitcher.selectOption('fil');

    // Verify language changed (check for Filipino text)
    await expect(
      page.getByText('Maligayang pagdating sa BETTERGOV.PH')
    ).toBeVisible();

    // Switch back to English
    await languageSwitcher.click();
    await languageSwitcher.selectOption('en');

    // Verify back to English
    await expect(page.getByText('Welcome to BETTERGOV.PH')).toBeVisible();
  });

  test('hotlines page should display emergency numbers', async ({ page }) => {
    await page.goto('/philippines/hotlines');

    // Check page loaded
    await expect(
      page.getByRole('heading', { level: 1, name: 'When you need help now' })
    ).toBeVisible();

    // Check for critical hotline numbers
    const hotline = page
      .getByRole('listitem')
      .filter({ hasText: 'National Emergency Hotline' });
    await expect(hotline.getByRole('link', { name: '911' })).toBeVisible();
  });

  test('government departments page should load', async ({ page }) => {
    await page.goto('/government/departments');

    // Check page loaded
    await expect(
      page.getByRole('heading', { level: 1, name: 'Cabinet departments' })
    ).toBeVisible();

    // Check that departments are listed
    await expect(
      page.getByText(/Showing [1-9]\d* of \d+ departments/)
    ).toBeVisible();
  });

  test('weather page should display weather information', async ({ page }) => {
    // The cities /api/weather serves (functions/api/weather.ts), each with its
    // own values so that one city's reading can't pass for another's
    const cities = [
      { name: 'manila', temp: 31, humidity: 71 },
      { name: 'cebu', temp: 29, humidity: 76 },
      { name: 'davao', temp: 28, humidity: 82 },
      { name: 'baguio', temp: 19, humidity: 93 },
    ];

    // CI has no weather API key, so serve a fixed response
    await page.route('**/api/weather', route =>
      route.fulfill({
        json: Object.fromEntries(
          cities.map(({ name, temp, humidity }) => [
            name,
            {
              main: { temp, humidity, pressure: 1010 },
              weather: [{ description: 'few clouds', icon: '02d' }],
              wind: { speed: 2 },
              visibility: 10000,
            },
          ])
        ),
      })
    );

    await page.goto('/data/weather');

    // Check page loaded
    await expect(
      page.getByRole('heading', { level: 1, name: 'Weather' })
    ).toBeVisible();

    // Check for weather sections
    const main = page.locator('main');
    await expect(main.getByText('Major cities')).toBeVisible();
    await expect(main.getByText('All cities')).toBeVisible();

    // Each city appears twice: its "Major cities" card and its "All cities" row
    for (const { name, temp, humidity } of cities) {
      const entries = main.getByText(new RegExp(`^${name}$`, 'i'));
      await expect(entries).toHaveCount(2);
      await expect(entries.first()).toBeVisible();
      await expect(entries.last()).toBeVisible();

      const card = entries.first().locator('xpath=../..');
      await expect(card.getByText(`${humidity}%`)).toBeVisible();

      const row = entries.last().locator('xpath=../..');
      await expect(
        row.getByText(new RegExp(`^${temp}°`)).filter({ visible: true })
      ).toBeVisible();
    }
  });

  test('flood control projects page should load', async ({ page }) => {
    await page.goto('/flood-control-projects');

    // Check page loaded
    await expect(
      page.getByRole('heading', { name: 'Flood Control Projects' }).first()
    ).toBeVisible();

    // Check for tabs
    await expect(
      page.getByRole('link', { name: 'Visual' }).first()
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Table' }).first()
    ).toBeVisible();

    // Switch to map view
    await page.getByRole('link', { name: 'Map' }).first().click();

    // Check map container is visible
    await expect(
      page.locator('div.leaflet-container.leaflet-touch').first()
    ).toBeVisible();
  });
});
