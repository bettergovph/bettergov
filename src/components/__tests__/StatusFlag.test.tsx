import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusFlag from '../v2/ui/StatusFlag';
import { STATE_LABELS, type DisplayState } from '../../lib/serviceStatus';

describe('<StatusFlag />', () => {
  it.each(Object.entries(STATE_LABELS) as [DisplayState, string][])(
    'shows a text label for %s',
    (state, label) => {
      render(<StatusFlag state={state} />);
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  );

  it('keeps the colour dot out of the accessibility tree', () => {
    const { container } = render(<StatusFlag state='down' />);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });
});
