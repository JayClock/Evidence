import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { verifyDirectoryOutput } from './directoryDiff.js';

let root: string;
let output: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'evidence-directory-diff-'));
  output = path.join(root, 'out');
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it('compares nested UTF-8 outputs byte for byte without writing', async () => {
  await mkdir(path.join(output, 'nested'), { recursive: true });
  const file = path.join(output, 'nested', 'é.txt');
  await writeFile(file, '验收\r\n');
  expect(verifyDirectoryOutput(output, { 'nested/é.txt': '验收\r\n' })).toEqual(
    {
      synchronized: true,
      missingFiles: [],
      staleFiles: [],
      extraFiles: [],
    },
  );
  expect(
    verifyDirectoryOutput(output, { 'nested/é.txt': '验收\n' }).staleFiles,
  ).toEqual(['nested/é.txt']);
  expect(await readFile(file, 'utf8')).toBe('验收\r\n');
});

it('returns sorted missing, stale and extra paths, including unexpected empty directories', async () => {
  await mkdir(path.join(output, 'notes'), { recursive: true });
  await mkdir(path.join(output, 'is-a-directory.json'));
  await writeFile(path.join(output, 'z-extra'), 'extra');
  await writeFile(path.join(output, 'changed'), 'changed');
  expect(
    verifyDirectoryOutput(output, {
      'z-missing': '',
      'is-a-directory.json': '{}',
      'a-missing': '',
      changed: 'original',
    }),
  ).toEqual({
    synchronized: false,
    missingFiles: ['a-missing', 'z-missing'],
    staleFiles: ['changed', 'is-a-directory.json'],
    extraFiles: ['notes', 'z-extra'],
  });
});

it('treats empty and absent output roots equivalently', async () => {
  for (const directory of [output, root]) {
    expect(verifyDirectoryOutput(directory, {}).synchronized).toBe(true);
    expect(verifyDirectoryOutput(directory, { 'suite.json': '{}' })).toEqual({
      synchronized: false,
      missingFiles: ['suite.json'],
      staleFiles: [],
      extraFiles: [],
    });
  }
});

it('rejects file and symlink roots without traversing them', async () => {
  await writeFile(output, 'file');
  expect(verifyDirectoryOutput(output, {}).synchronized).toBe(false);
  await rm(output);
  const other = path.join(root, 'other');
  await mkdir(other);
  await symlink(other, output, 'junction');
  for (const directory of [output, output + path.sep]) {
    expect(verifyDirectoryOutput(directory, {})).toMatchObject({
      synchronized: false,
      extraFiles: ['.'],
    });
  }
});

it('classifies links at expected paths as stale and unexpected links as extra', async () => {
  const other = path.join(root, 'other');
  await mkdir(other);
  await writeFile(path.join(other, 'ignored.txt'), 'nested');
  await mkdir(output);
  await symlink(other, path.join(output, 'expected'), 'junction');
  await symlink(other, path.join(output, 'extra'), 'junction');
  expect(verifyDirectoryOutput(output, { expected: 'not read' })).toEqual({
    synchronized: false,
    missingFiles: [],
    staleFiles: ['expected'],
    extraFiles: ['extra'],
  });
});

it('omits ignored paths from both sides, including files in otherwise unused directories', async () => {
  await mkdir(path.join(output, 'smoke'), { recursive: true });
  await writeFile(path.join(output, 'smoke', 'actual.bru'), 'ignored');
  await writeFile(path.join(output, 'suite.json'), '{}');
  const ignore = (relative: string) => relative.endsWith('.bru');
  expect(
    verifyDirectoryOutput(
      output,
      {
        'smoke/expected.bru': 'also ignored',
        'suite.json': '{}',
      },
      { ignore },
    ).synchronized,
  ).toBe(true);
  expect(
    verifyDirectoryOutput(
      path.join(root, 'absent'),
      {
        'expected.bru': 'ignored',
      },
      { ignore },
    ).synchronized,
  ).toBe(true);
});

it('supports comparing digests of binary files', async () => {
  await mkdir(output);
  const bytes = Buffer.from([0xff, 0x00, 0xfe]);
  await writeFile(path.join(output, 'binary'), bytes);
  const encode = (input: Buffer) =>
    createHash('sha256').update(input).digest('hex');
  const expected = { binary: encode(bytes) };
  expect(verifyDirectoryOutput(output, expected, { encode }).synchronized).toBe(
    true,
  );
  expect(verifyDirectoryOutput(output, expected).staleFiles).toEqual([
    'binary',
  ]);
});
