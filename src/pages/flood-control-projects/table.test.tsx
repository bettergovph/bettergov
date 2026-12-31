import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import FloodControlProjectsTable from './table';

vi.mock('../../lib/search', () => ({
  createSearchClient: () => ({ searchClient: {} }),
}));
vi.mock('../../lib/exportData', () => ({ exportMeilisearchData: vi.fn() }));
vi.mock('react-helmet-async', () => ({ Helmet: () => null }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('react-instantsearch', () => ({
  InstantSearch: ({ children }: { children: ReactNode }) => children,
  Configure: () => null,
  useHits: () => ({
    hits: [
      { objectID: 'a', ProjectDescription: 'Alpha', ContractCost: '100' },
      { objectID: 'b', ProjectDescription: 'Beta', ContractCost: '20' },
    ],
    results: { nbHits: 2 },
  }),
}));

it('exposes the active sort on the column header and keeps focus when sorting', () => {
  render(
    <MemoryRouter>
      <FloodControlProjectsTable />
    </MemoryRouter>
  );
  const table = screen.getByRole('table');
  const headers = within(table).getAllByRole('columnheader');
  expect(headers).toHaveLength(8);
  for (const header of headers) {
    expect(header).toHaveAttribute('scope', 'col');
    const button = within(header).getByRole('button', {
      name: header.textContent!,
    });
    expect(button).toHaveAttribute('type', 'button');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  }

  const checkSort = (header: HTMLElement, direction: string, first: string) => {
    expect(table.querySelectorAll('[aria-sort]')).toHaveLength(1);
    expect(header).toHaveAttribute('aria-sort', direction);
    expect(within(table).getAllByRole('cell')[0]).toHaveTextContent(first);
  };
  checkSort(headers[0], 'ascending', 'Alpha');
  const cost = within(headers[7]).getByRole('button', {
    name: 'Contract Cost',
  });
  cost.focus();
  fireEvent.click(cost);
  checkSort(headers[7], 'ascending', 'Beta');
  expect(cost).toHaveFocus();
  fireEvent.click(cost);
  checkSort(headers[7], 'descending', 'Alpha');
  expect(cost).toHaveFocus();
  fireEvent.click(within(headers[0]).getByRole('button'));
  checkSort(headers[0], 'ascending', 'Alpha');
});
