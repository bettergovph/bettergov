import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Hotlines from '../Hotlines';

describe('Hotline links', () => {
  it('keeps digits from the availability note out of the phone number', () => {
    render(<Hotlines />);

    expect(
      screen.getByRole('link', { name: '1342 (24/7 Hotline)' })
    ).toHaveAttribute('href', 'tel:1342');
  });

  it('shows ranges and text instructions without making them voice calls', () => {
    render(<Hotlines />);

    for (const label of [
      '(02) 8911-5061 to 65 local 100',
      '(02) 8527-8481 to 89',
      'Text LTOHELP to 2600 (All networks)',
      '0918-912-2813 (Text Hotline)',
    ]) {
      expect(screen.getByText(label).closest('a')).toBeNull();
    }
  });

  it('keeps short codes and formatted landlines callable', () => {
    render(<Hotlines />);

    expect(screen.getByRole('link', { name: '911' })).toHaveAttribute(
      'href',
      'tel:911'
    );
    expect(
      screen.getByRole('link', { name: '(02) 8911-1406' })
    ).toHaveAttribute('href', 'tel:0289111406');
  });
});
