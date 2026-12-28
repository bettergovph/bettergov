import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { serviceCategories } from '../../data/cms';
import Footer from '../v2/layout/Footer';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

const renderFooter = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>
  );

describe('<Footer />', () => {
  it('links Taxes & BIR to the tax category', () => {
    renderFooter();
    expect(screen.getByRole('link', { name: 'Taxes & BIR' })).toHaveAttribute(
      'href',
      '/services?category=tax'
    );
  });

  it('only links to service categories that exist', () => {
    renderFooter();
    const validSlugs = serviceCategories.categories.map(c => c.slug);
    const linkedSlugs = screen
      .getAllByRole('link')
      .map(link => link.getAttribute('href') ?? '')
      .filter(href => href.startsWith('/services?category='))
      .map(href => href.replace('/services?category=', ''));

    expect(linkedSlugs.length).toBeGreaterThan(0);
    for (const slug of linkedSlugs) {
      expect(validSlugs).toContain(slug);
    }
  });
});
