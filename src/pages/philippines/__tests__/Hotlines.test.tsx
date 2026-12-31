import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Hotlines from '../Hotlines';

const linksFor = (label: string) =>
  screen.getAllByRole('link', { name: label }).map(a => a.getAttribute('href'));

describe('Hotlines call links', () => {
  it.each([
    ['911', 'tel:911'],
    ['143 (Hotline)', 'tel:143'],
    ['1342 (24/7 Hotline)', 'tel:1342'],
    ['(02) 8911-1406', 'tel:0289111406'],
    ['(02) 8911-5061 to 65 local 100', 'tel:0289115061'],
    ['(02) 8931-8101 to 07', 'tel:0289318101'],
    ['(02) 8527-8385 to 95 (National Blood Center)', 'tel:0285278385'],
    ['(02) 8527-8481 to 89', 'tel:0285278481'],
    ['(02) 8527-3880 to 85', 'tel:0285273880'],
    ['(02) 8882-4151 to 77', 'tel:0288824151'],
    ['(02) 8922-9061 to 63', 'tel:0289229061'],
    ['(02) 8426-1468 to 79', 'tel:0284261468'],
    ['(02) 8931-8101 to 07 (DSWD)', 'tel:0289318101'],
    ['(02) 8723-0401 to 20 (PNP)', 'tel:0287230401'],
    ['(02) 8531-9001 to 10 local 201', 'tel:0285319001'],
  ])('dials the right number for "%s"', (label, href) => {
    render(<Hotlines />);
    expect(new Set(linksFor(label))).toEqual(new Set([href]));
  });

  it('shows text instructions without a call link', () => {
    render(<Hotlines />);
    const label = 'Text LTOHELP to 2600 (All networks)';
    expect(screen.getByText(label).closest('a')).toBeNull();
  });
});
