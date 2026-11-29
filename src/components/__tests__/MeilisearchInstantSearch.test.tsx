import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Hit } from '../search/MeilisearchInstantSearch';

const renderHit = (hit: Record<string, unknown>) =>
  render(
    <MemoryRouter>
      <Hit hit={hit} />
    </MemoryRouter>
  );

describe('home search <Hit />', () => {
  it('opens an agency in place on its directory page, never /directory/<slug>', () => {
    renderHit({
      type: 'directory_item',
      slug: 'department-of-trade-and-industry',
      office_name: 'DEPARTMENT OF TRADE AND INDUSTRY',
      siteUrl: '/government/departments/department-of-trade-and-industry',
    });
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe(
      '/government/departments/department-of-trade-and-industry'
    );
    expect(link.getAttribute('target')).toBeNull();
  });

  it('opens an agency website in a new tab', () => {
    renderHit({
      type: 'website',
      slug: 'dti',
      name: 'Department of Trade and Industry',
      website: 'www.dti.gov.ph',
    });
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('https://www.dti.gov.ph');
    expect(link.getAttribute('target')).toBe('_blank');
  });
});
