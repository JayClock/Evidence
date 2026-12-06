import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

it('ships a Windows ICO with all five recommended icon sizes', () => {
  const ico = readFileSync(
    path.join(import.meta.dirname, '../build-assets/icon.ico'),
  );
  expect(ico.readUInt16LE(0)).toBe(0);
  expect(ico.readUInt16LE(2)).toBe(1);
  const count = ico.readUInt16LE(4);
  const endOfDirectory = 6 + count * 16;
  const sizes = [];
  for (let index = 0; index < count; index += 1) {
    const entry = 6 + index * 16;
    const size = ico.readUInt8(entry) || 256;
    expect(ico.readUInt8(entry + 1) || 256).toBe(size);
    const length = ico.readUInt32LE(entry + 8);
    const offset = ico.readUInt32LE(entry + 12);
    expect(length).toBeGreaterThan(0);
    expect(offset).toBeGreaterThanOrEqual(endOfDirectory);
    expect(offset + length).toBeLessThanOrEqual(ico.length);
    sizes.push(size);
  }
  expect(sizes).toEqual(expect.arrayContaining([16, 24, 32, 48, 256]));
});
