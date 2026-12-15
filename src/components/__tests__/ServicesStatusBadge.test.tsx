import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v6';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import Services from '../../pages/services/index';

vi.mock('../../data/cms', () => {
  const record = (service: string, url: string) => ({
    service,
    url,
    id: url,
    slug: service.toLowerCase().replace(/\W+/g, '-'),
    published: true,
    featured: false,
    category: { name: 'Tax', slug: 'tax' },
    subcategory: { name: 'Registration', slug: 'registration' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  return {
    serviceCategories: {
      categories: [
        {
          category: 'Tax',
          slug: 'tax',
          subcategories: [{ name: 'Registration', slug: 'registration' }],
        },
      ],
    },
    services: {
      tax: [
        record('Register on ORUS', 'https://orus.bir.gov.ph/'),
        record('Not checked yet service', 'https://new.gov.ph/'),
      ],
    },
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === 'string' ? fallback : key,
  }),
}));

beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            updatedAt: '2026-12-03T08:00:00.000Z',
            checkEveryMinutes: 45,
            results: {
              'https://orus.bir.gov.ph/': {
                state: 'maintenance',
                reason: 'Page title says “Under Maintenance”',
                httpStatus: 200,
                responseMs: 380,
                checkedAt: '2026-12-03T08:00:00.000Z',
                consecutiveFailures: 0,
                history: [],
              },
            },
          })
        )
    )
  );
});

afterAll(() => vi.unstubAllGlobals());

describe('/services status badges', () => {
  it('shows a checked service’s status and nothing for an unchecked one', async () => {
    window.history.pushState({}, '', '/services');
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/services']}>
          <NuqsAdapter>
            <Services />
          </NuqsAdapter>
        </MemoryRouter>
      </HelmetProvider>
    );

    const orus = screen.getByText('Register on ORUS').closest('li')!;
    expect(await within(orus).findByText('Maintenance')).toBeInTheDocument();
    expect(within(orus).getByText('Status:')).toHaveClass('sr-only');

    const fresh = screen.getByText('Not checked yet service').closest('li')!;
    expect(within(fresh).queryByText('Status:')).toBeNull();

    expect(
      screen.getByRole('link', { name: /Service status/ })
    ).toHaveAttribute('href', '/services/status');
  });
});
