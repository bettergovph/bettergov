import { act, fireEvent, render, screen } from '@testing-library/react';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v6';
import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter } from 'react-router-dom';
import { afterAll, expect, it, vi } from 'vitest';
import { fetchWithCache } from '../../../lib/api';
import NewsIndex from '../index';

vi.mock('../../../lib/api', () => ({ fetchWithCache: vi.fn() }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

afterAll(() => {
  window.history.replaceState(null, '', '/');
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

it('drops the previous news pagination when a new category fails to load', async () => {
  window.history.replaceState(null, '', '/news?page=2');
  HTMLElement.prototype.scrollIntoView = vi.fn();
  let failRequest!: (error: Error) => void;
  const pending = new Promise((_, reject) => {
    failRequest = reject;
  });
  vi.mocked(fetchWithCache)
    .mockResolvedValueOnce({
      data: {
        news: [{ id: 1, description: 'Latest announcement', category_id: 1 }],
        meta: {
          pagination: { total: 13, count: 1, current_page: 2, per_page: 12 },
        },
      },
    })
    .mockReturnValueOnce(pending);

  render(
    <HelmetProvider>
      <BrowserRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <NuqsAdapter>
          <NewsIndex />
        </NuqsAdapter>
      </BrowserRouter>
    </HelmetProvider>
  );

  expect(await screen.findByText('13–13 of 13')).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Previous page' })
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole('link', { name: 'Circular' }));
  expect(await screen.findByText('Loading news…')).toBeInTheDocument();
  expect
    .soft(screen.queryByRole('navigation', { name: 'News pagination' }))
    .toBeNull();

  await act(async () => {
    failRequest(new Error('Feed unavailable'));
  });
  expect(await screen.findByRole('status')).toBeInTheDocument();
  expect(screen.queryByText('13–13 of 13')).not.toBeInTheDocument();
});
