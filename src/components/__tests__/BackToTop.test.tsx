import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Navbar from '../layout/Navbar';

vi.mock('../v2/layout', () => ({ Masthead: () => null }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

describe('Back to top', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('offers a return to the top after scrolling a screen down', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    render(<Navbar />);
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();

    vi.stubGlobal('scrollY', window.innerHeight);
    fireEvent.scroll(window);
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);

    vi.stubGlobal('scrollY', 0);
    fireEvent.scroll(window);
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
  });

  it('accounts for restored scroll position and viewport changes', () => {
    vi.stubGlobal('scrollY', 800);
    vi.stubGlobal('innerHeight', 600);
    render(<Navbar />);
    expect(screen.getByRole('button', { name: 'Back to top' })).toBeVisible();

    vi.stubGlobal('innerHeight', 900);
    fireEvent.resize(window);
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
  });
});
