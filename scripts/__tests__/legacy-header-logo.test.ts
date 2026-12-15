import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps the header logo used by the Transparency and Tax Directory sites available', () => {
  const logo = readFileSync(
    'public/logos/svg/BetterGov_Icon-Primary.svg',
    'utf8'
  );
  const svg = new DOMParser().parseFromString(logo, 'image/svg+xml');

  expect(svg.documentElement.localName).toBe('svg');
  expect(svg.querySelector('path')).not.toBeNull();
});
