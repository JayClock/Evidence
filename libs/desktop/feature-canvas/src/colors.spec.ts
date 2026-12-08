import { expect, it } from 'vitest';
import {
  HTTP_METHOD_STYLES,
  httpMethodStyle,
} from '@evidence-poc/desktop-ui-kit';
import {
  CATEGORY_TOKENS,
  FLOW_HIGHLIGHT_STYLES,
  ROLE_BADGE_STYLE,
} from './colors';

// WCAG relative luminance for the palette's six-digit sRGB colors.
function luminance(hex: string) {
  const linear = (offset: number) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}

function contrastRatio(foreground: string, background: string) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

it.each(Object.values(CATEGORY_TOKENS))(
  'keeps $label legible on label tints and business cards',
  (token) => {
    expect(contrastRatio(token.text, token.tint)).toBeGreaterThanOrEqual(6.5);
    expect(contrastRatio('#0f172a', token.businessFill)).toBeGreaterThanOrEqual(
      12,
    );
  },
);

it.each(Object.entries(HTTP_METHOD_STYLES))(
  'keeps %s method text legible on the shared badge',
  (method, style) => {
    expect(
      contrastRatio(style.color, style.backgroundColor),
    ).toBeGreaterThanOrEqual(4.5);
    expect(httpMethodStyle(method.toLowerCase())).toBe(style);
  },
);

it('shares PUT/PATCH visuals and uses a neutral fallback for unknown methods', () => {
  expect(httpMethodStyle('PATCH')).toBe(httpMethodStyle('PUT'));
  expect(httpMethodStyle('OPTIONS')).toBe(HTTP_METHOD_STYLES.fallback);
});

it('keeps small responsibility labels legible on amber', () => {
  expect(
    contrastRatio(ROLE_BADGE_STYLE.text, ROLE_BADGE_STYLE.fill),
  ).toBeGreaterThanOrEqual(8);
});

it.each(['primary', 'shared', 'breach'] as const)(
  'keeps white step numbers legible on the %s flow color',
  (role) => {
    expect(
      contrastRatio('#ffffff', FLOW_HIGHLIGHT_STYLES[role]),
    ).toBeGreaterThanOrEqual(4.5);
  },
);
