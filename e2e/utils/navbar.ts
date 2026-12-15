import { Page } from '@playwright/test';
import { mobileCheck } from './device';

/**
 * Open a navbar section and follow one of its links.
 *
 * On desktop the section is hovered to reveal its menu. On mobile the
 * hamburger menu is opened and the section is expanded.
 *
 * @param page Playwright page instance/object
 * @param option Navbar main option
 * @param subOption Link inside that option's menu
 */
export async function navigate(
  page: Page,
  option:
    | 'Philippines'
    | 'Services'
    | 'News'
    | 'Travel'
    | 'Directory'
    | 'Transparency',
  subOption: string
): Promise<void> {
  const banner = page.getByRole('banner');

  if (await mobileCheck()) {
    await banner.getByRole('button', { name: 'Toggle menu' }).click();
    await banner.getByRole('button', { name: option, exact: true }).click();
    await banner.getByRole('link', { name: subOption }).click();
    return;
  }

  const primaryNav = banner.getByRole('navigation', { name: 'Primary' });
  await primaryNav.getByRole('button', { name: option, exact: true }).hover();
  await primaryNav.getByRole('menuitem', { name: subOption }).click();
}
