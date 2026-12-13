import { expect, it } from 'vitest';
import { parseNavigation } from './httpNavigation.js';

it.each([false, true])(
  'keeps HAL alternatives in declaration order (reversed: %s)',
  (reverse) => {
    const alternatives = [
      { href: '/orders/{id}', name: 'current', templated: true },
      { href: '/orders/latest', name: 'current', templated: false },
      { href: 'history', name: 'previous', templated: false },
    ];
    if (reverse) alternatives.reverse();
    const navigation = parseNavigation({
      _links: {
        self: { href: '/orders', name: 3 },
        'ev:order': [
          { href: '/bad address' },
          ...alternatives,
          { href: '/bad\\address' },
        ],
      },
      _embedded: { 'ev:other': { _links: { self: { href: '/elsewhere' } } } },
    });
    expect(navigation.listNavigation()).toEqual([
      { kind: 'link', rel: 'self', href: '/orders' },
      ...alternatives.map(({ href, name }) => ({
        kind: 'link',
        rel: 'ev:order',
        href,
        name,
      })),
    ]);
    const first = alternatives[0]!;
    const named = alternatives.find(({ name }) => name === 'current')!;
    expect(navigation.link('ev:order')).toEqual({
      href: first.href,
      templated: first.templated,
    });
    expect(navigation.link('ev:order', 'current')).toEqual({
      href: named.href,
      templated: named.templated,
    });
    expect(navigation.link('ev:order', 'missing')).toBeUndefined();
    expect(navigation.link('ev:other')).toBeUndefined();
  },
);
