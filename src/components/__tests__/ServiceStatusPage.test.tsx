import { fireEvent, render, screen, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ServiceStatusPage from '../../pages/services/status';
import {
  displayStateFor,
  fetchServiceStatus,
  type ServiceStatusResponse,
} from '../../lib/serviceStatus';

// English defaults with {{placeholders}} filled, as i18next does at runtime.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown, values?: Record<string, unknown>) =>
      typeof fallback === 'string'
        ? fallback.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
            String(values?.[name] ?? '')
          )
        : key,
  }),
}));

vi.mock('../../data/cms', () => {
  const record = (service: string, url: string, agency?: string) => ({
    service,
    url,
    agency,
    id: url,
    slug: service,
    published: true,
    featured: false,
    category: { name: 'Tax', slug: 'tax' },
    subcategory: { name: 'Registration', slug: 'registration' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  return {
    services: {
      tax: [
        record('Apply for a Passport', 'https://passport.gov.ph/', 'DFA'),
        record('Register on ORUS', 'https://orus.bir.gov.ph/', 'BIR'),
        record('eGov PH', 'https://egov.gov.ph/'),
        record('Brand-new service', 'https://new.gov.ph/'),
        record('Untracked service', 'https://untracked.gov.ph/'),
      ],
    },
  };
});

// The mocked records use their names as slugs.
vi.mock('../../data/trackedServices', () => ({
  TRACKED_SERVICE_SLUGS: [
    'Apply for a Passport',
    'Register on ORUS',
    'eGov PH',
    'Brand-new service',
  ],
}));

const now = new Date().toISOString();
const SNAPSHOT: ServiceStatusResponse = {
  updatedAt: now,
  checkEveryMinutes: 45,
  results: {
    'https://orus.bir.gov.ph/': {
      state: 'maintenance',
      reason:
        'Page title says “Bureau of Internal Revenue - Under Maintenance”',
      httpStatus: 200,
      responseMs: 380,
      checkedAt: now,
      consecutiveFailures: 0,
      history: [
        { t: '2026-12-03T07:00:00.000Z', s: 'operational' },
        { t: '2026-12-03T07:45:00.000Z', s: 'maintenance' },
      ],
    },
    'https://egov.gov.ph/': {
      state: 'operational',
      reason: 'Responded normally (HTTP 200)',
      httpStatus: 200,
      responseMs: 420,
      checkedAt: now,
      consecutiveFailures: 0,
      history: [{ t: '2026-12-03T07:45:00.000Z', s: 'operational' }],
    },
    'https://passport.gov.ph/': {
      state: 'unsupported',
      reason: 'The site blocks automated checks (HTTP 403)',
      httpStatus: 403,
      responseMs: 210,
      checkedAt: now,
      consecutiveFailures: 0,
      history: [{ t: '2026-12-03T07:45:00.000Z', s: 'unsupported' }],
    },
  },
};

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockImplementation(
    async () => new Response(JSON.stringify(SNAPSHOT))
  );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderPage = () =>
  render(
    <HelmetProvider>
      <ServiceStatusPage />
    </HelmetProvider>
  );

describe('service status client', () => {
  it('reads /api/service-status from the same origin', async () => {
    await expect(fetchServiceStatus()).resolves.toMatchObject({
      checkEveryMinutes: 45,
    });
    expect(fetchMock.mock.calls[0]?.[0] ?? '/api/service-status').toBe(
      '/api/service-status'
    );
  });

  it('shows "pending" for a service with no result yet', () => {
    expect(displayStateFor(SNAPSHOT, 'https://new.gov.ph/')).toBe('pending');
    expect(displayStateFor(null, 'https://orus.bir.gov.ph/')).toBe('pending');
  });
});

describe('<ServiceStatusPage />', () => {
  it('lists only the tracked services', async () => {
    renderPage();
    await screen.findByText(/under maintenance and/);
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.queryByText('Untracked service')).not.toBeInTheDocument();
  });

  it('lists problems first and explains why', async () => {
    renderPage();
    expect(
      await screen.findByText(/0 down, 1 under maintenance and 0 having issues/)
    ).toBeInTheDocument();

    const items = screen.getAllByRole('listitem');
    expect(within(items[0]).getByText('Register on ORUS')).toBeInTheDocument();
    expect(within(items[0]).getByText('Maintenance')).toBeInTheDocument();
    expect(within(items[0]).getByText(/Under Maintenance/)).toBeInTheDocument();
    expect(
      within(items[0]).getByRole('img', { name: /Last 2 checks/ })
    ).toBeInTheDocument();
  });

  it('filters by status and shows a blocked check as unsupported, never down', async () => {
    renderPage();
    await screen.findByText(/under maintenance and/);

    fireEvent.click(screen.getByRole('button', { name: /^Unsupported/ }));
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(
      within(items[0]).getByText('Apply for a Passport')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Down/ }));
    expect(
      screen.getByText('No services match this filter.')
    ).toBeInTheDocument();
  });

  it('marks services with no result as not checked yet', async () => {
    renderPage();
    await screen.findByText(/under maintenance and/);
    fireEvent.click(screen.getByRole('button', { name: /^Not checked yet/ }));
    expect(screen.getByText('Brand-new service')).toBeInTheDocument();
  });
});
