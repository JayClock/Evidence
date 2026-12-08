import { describe, expect, it } from 'vitest';
import { readResponsePath } from './responsePath.js';

describe('readResponsePath', () => {
  it('reads a single own field at a quoted path and array index', () => {
    const body = { items: [{ 'a.b': false }] };
    expect(readResponsePath(body, '$.items[0]["a.b"]')).toBe(false);
    expect(readResponsePath(body, '$.items[1]["a.b"]')).toBeUndefined();
    expect(readResponsePath(body, '$')).toBe(body);
  });

  it('does not follow inherited properties or accept wildcard paths', () => {
    const body: unknown = Object.create({ hidden: 42 });
    expect(readResponsePath(body, '$.hidden')).toBeUndefined();
    expect(readResponsePath({}, '$.constructor.name')).toBeUndefined();
    expect(() => readResponsePath([], '$[*]')).toThrow('single-node');
  });
});
