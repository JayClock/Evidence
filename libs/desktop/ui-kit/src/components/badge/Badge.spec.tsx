import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Badge } from './Badge';
import { Kbd, KbdChord } from './Kbd';

describe('Badge', () => {
  it('reads as a status word, not a control', () => {
    render(<Badge>3 项发现</Badge>);

    const badge = screen.getByText('3 项发现');

    expect(badge).toHaveAttribute('data-slot', 'badge');
    expect(badge.tagName).toBe('SPAN');
  });

  it.each([
    'success',
    'warning',
    'info',
    'evidence',
    'participant',
    'role',
  ] as const)('uses the %s palette', (variant) => {
    render(<Badge variant={variant}>状态</Badge>);
    const token = ['evidence', 'participant', 'role'].includes(variant)
      ? `domain-${variant}`
      : variant;
    expect(screen.getByText('状态')).toHaveClass(
      `text-${token}`,
      `bg-${token}-subtle`,
      `border-${token}-border`,
    );
  });
});

describe('Kbd', () => {
  it.each([
    ['Macintosh', ['⌘', 'Shift', '⌫']],
    ['Windows NT', ['Ctrl', 'Shift', 'Backspace']],
  ])('prints the keys on a %s keyboard', (platform, keys) => {
    const agent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(`Mozilla/5.0 (${platform})`);
    try {
      const { container } = render(<KbdChord chord="⌘+Shift+⌫" />);
      expect(
        Array.from(container.querySelectorAll('kbd'), (key) => key.textContent),
      ).toEqual(keys);
    } finally {
      agent.mockRestore();
    }
  });

  it('keeps a single key as a single cap', () => {
    render(<Kbd>Esc</Kbd>);

    expect(screen.getByText('Esc')).toHaveAttribute('data-slot', 'kbd');
  });
});
