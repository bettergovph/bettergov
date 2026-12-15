import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { entriesByKind } from '../../lib/directory';
import DirectoryResults from '../v2/directory/DirectoryResults';

const departments = entriesByKind('department');

function searchFor(value: string) {
  render(
    <MemoryRouter>
      <DirectoryResults entries={departments} />
    </MemoryRouter>
  );
  const input = screen.getByRole('searchbox', { name: 'Search directory' });
  fireEvent.change(input, { target: { value } });
  return input;
}

describe('DirectoryResults', () => {
  it('ignores surrounding spaces without rewriting the search input', () => {
    const input = searchFor('  department of health  ');

    expect(screen.getByText(/Showing/)).toHaveTextContent(
      `Showing 1 of ${departments.length} entries for “department of health”`
    );
    expect(
      screen.getByRole('link', { name: 'Department of Health' })
    ).toBeInTheDocument();
    expect(input).toHaveValue('  department of health  ');
  });

  it('does not show an active filter for whitespace alone', () => {
    searchFor('   ');

    expect(screen.getByText(/Showing/).textContent).toBe(
      `Showing ${departments.length} of ${departments.length} entries`
    );
    expect(
      screen.queryByRole('button', { name: 'Clear filters' })
    ).not.toBeInTheDocument();
  });
});
