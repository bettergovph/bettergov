import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import MobileMenu from '../v2/layout/MobileMenu';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback: string) => fallback,
    i18n: { language: 'en' },
  }),
}));

function renderMenu() {
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <Routes>
        <Route path='/' element={<MobileMenu onClose={onClose} />} />
        <Route path='/guides' element={<h1>Guides</h1>} />
      </Routes>
    </MemoryRouter>
  );
  return onClose;
}

describe('MobileMenu', () => {
  it('follows Guides and closes the menu on the first tap', () => {
    const onClose = renderMenu();
    fireEvent.click(screen.getByText('Guides'));
    expect(screen.getByRole('heading', { name: 'Guides' })).toBeVisible();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('expands sections with children without closing the menu', () => {
    const onClose = renderMenu();
    fireEvent.click(screen.getByRole('button', { name: 'News' }));
    expect(screen.getByRole('link', { name: 'All News' })).toHaveAttribute(
      'href',
      '/news'
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
