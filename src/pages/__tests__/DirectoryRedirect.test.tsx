import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import DirectoryRedirect from '../DirectoryRedirect';

const Where = () => {
  const { pathname, search } = useLocation();
  return <p data-testid='where'>{pathname + search}</p>;
};

const landOn = (path: string) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path='/directory/:slug' element={<DirectoryRedirect />} />
        <Route path='*' element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
  return screen.getByTestId('where').textContent;
};

describe('<DirectoryRedirect />', () => {
  it("sends a directory slug to that entry's page", () => {
    expect(landOn('/directory/department-of-trade-and-industry')).toBe(
      '/government/departments/department-of-trade-and-industry'
    );
  });

  it('searches for the name when no entry has the slug', () => {
    expect(landOn('/directory/bureau-of-no-such-thing')).toBe(
      '/search?q=bureau%20of%20no%20such%20thing'
    );
  });
});
