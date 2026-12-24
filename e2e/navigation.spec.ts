import { test, expect } from '@playwright/test';
import { navigate } from './utils/navbar';

test.describe('Navigation', () => {
  test('should navigate through main sections', async ({ page }) => {
    await page.goto('/');

    await navigate(page, 'Philippines', 'About the Philippines');
    await expect(page).toHaveURL(/\/philippines\/about$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'About the Philippines'
    );

    await navigate(page, 'Directory', 'Departments');
    await expect(page).toHaveURL(/\/government\/departments$/);

    await navigate(page, 'Travel', 'Visiting the Philippines');
    await expect(page).toHaveURL(/\/travel\/visa(\?|$)/);
  });

  test('should have working footer links', async ({ page }) => {
    await page.goto('/');

    // Scroll to footer
    await page.locator('footer').scrollIntoViewIfNeeded();

    // Test Terms of Use link
    await page
      .locator('footer')
      .getByRole('link', { name: 'Terms of Use' })
      .click();
    await expect(page).toHaveURL(/\/terms-of-service$/);

    // Go back to homepage
    await page.goto('/');
    await page.locator('footer').scrollIntoViewIfNeeded();

    // Test Contact link
    await page.locator('footer').getByRole('link', { name: 'Contact' }).click();
    await expect(page).toHaveURL(/\/contact$/);
  });

  test('branch navigation should work', async ({ page }) => {
    // Navigate to a deep page
    await page.goto('/government/departments');

    // The current section is marked in the tabs
    const tabs = page.getByRole('navigation', { name: 'Government sections' });
    await expect(
      tabs.getByRole('link', { name: 'Departments' })
    ).toHaveAttribute('aria-current', 'page');

    const localTab = tabs.getByRole('link', { name: 'Local Government' });
    await localTab.click();

    await expect(localTab).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveURL(/\/government\/local$/);
  });
});
