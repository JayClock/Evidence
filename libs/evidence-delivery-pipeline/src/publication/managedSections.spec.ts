import { expect, it } from 'vitest';
import {
  mergeManagedSection,
  verifyManagedSection,
} from './managedSections.js';

const start = '<!-- EXAMPLE:START -->';
const end = '<!-- EXAMPLE:END -->';
const block = `${start}\n\nGenerated\n\n${end}`;

it('creates an empty file or appends the block with a blank line', () => {
  for (const [file, prefix] of [
    ['', ''],
    ['# Guide', '# Guide\n\n'],
    ['# Guide\n', '# Guide\n\n'],
    ['# Guide\n\n', '# Guide\n\n'],
    ['# Guide\r\n', '# Guide\r\n\r\n'],
    ['# Guide\r\n\r\n', '# Guide\r\n\r\n'],
  ] as const) {
    expect(verifyManagedSection(Buffer.from(file), block)).toBe('missing');
    const merged = mergeManagedSection(Buffer.from(file), block);
    expect(merged.toString()).toBe(`${prefix}${block}\n`);
    expect(verifyManagedSection(merged, block)).toBe('synchronized');
    expect(mergeManagedSection(merged, block)).toEqual(merged);
  }
});

it('changes only interior bytes, including when surrounding bytes are not valid UTF-8', () => {
  const before = Buffer.from([0xef, 0xbb, 0xbf, 0xff]);
  const after = Buffer.from('  \r\n用户内容');
  const existing = Buffer.concat([
    before,
    Buffer.from(`${start}\r\nOld\r\n${end}`),
    after,
  ]);
  expect(verifyManagedSection(existing, block)).toBe('stale');
  const merged = mergeManagedSection(existing, block);
  expect(merged).toEqual(Buffer.concat([before, Buffer.from(block), after]));
  expect(verifyManagedSection(merged, block)).toBe('synchronized');
  expect(
    verifyManagedSection(Buffer.from(block.replaceAll('\n', '\r\n')), block),
  ).toBe('stale');
  const crlfBlock = block.replaceAll('\n', '\r\n');
  const crlfMerged = mergeManagedSection(existing, crlfBlock);
  expect(crlfMerged).toEqual(
    Buffer.concat([before, Buffer.from(crlfBlock), after]),
  );
  expect(verifyManagedSection(crlfMerged, crlfBlock)).toBe('synchronized');
  expect(mergeManagedSection(crlfMerged, crlfBlock)).toEqual(crlfMerged);
});

it.each([start, end, `${end}\n${start}`, `${block}\n${block}`])(
  'does not overwrite a malformed or ambiguous block (%s)',
  (file) => {
    expect(verifyManagedSection(Buffer.from(file), block)).toBe('stale');
    expect(() => mergeManagedSection(Buffer.from(file), block)).toThrow(
      'MANAGED_SECTION_MALFORMED',
    );
  },
);
