import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { digestBytes } from '@evidence/schema';
import { expect, it } from 'vitest';
import {
  writeDirectoryAtomically,
  writeDirectorySetAtomically,
  withStagedDirectories,
  writeFileAtomically,
} from './atomicIo.js';

it('hashes equivalent string and Buffer content as SHA-256', () => {
  expect(digestBytes('abc')).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
  expect(digestBytes(Buffer.from('abc'))).toBe(digestBytes('abc'));
});

it('retains existing bytes and removes staging files when publication aborts', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'evidence-file-'));
  const directory = path.join(root, 'nested');
  const file = path.join(directory, 'report.json');
  try {
    await writeFileAtomically(file, 'original');
    await expect(
      writeFileAtomically(file, Buffer.from('replacement'), {
        beforeRename: () => {
          throw new Error('cancelled');
        },
      }),
    ).rejects.toThrow('cancelled');
    await expect(
      writeFileAtomically(file, 'replacement', { overwrite: false }),
    ).rejects.toMatchObject({ code: 'EEXIST' });
    expect(readFileSync(file, 'utf8')).toBe('original');
    expect(readdirSync(directory)).toEqual(['report.json']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('publishes nested files and rejects traversal without replacing the previous tree', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'evidence-output-'));
  const out = path.join(root, 'nested', 'out');
  try {
    const nested = path.join(out, 'flows/first/request.bru');
    writeDirectoryAtomically(out, { 'flows/first/request.bru': 'original' });
    for (const bad of [
      '../escaped',
      'sub/../escape',
      'sub/.. /escape',
      '/absolute',
      'a\\b',
      'C:/absolute',
      'a/AUX.json',
      'a/b?.json',
      'a/next.',
    ]) {
      expect(() =>
        writeDirectoryAtomically(out, { 'replacement.json': '{}', [bad]: 'x' }),
      ).toThrow('OUTPUT_NAME_INVALID');
      expect(readFileSync(nested, 'utf8')).toBe('original');
      expect(existsSync(path.join(out, 'replacement.json'))).toBe(false);
      expect(existsSync(path.join(root, 'escaped'))).toBe(false);
    }
    writeDirectoryAtomically(out, { 'next/request.bru': 'replacement' });
    expect(readFileSync(path.join(out, 'next/request.bru'), 'utf8')).toBe(
      'replacement',
    );
    expect(existsSync(nested)).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('stages both delivery trees and restores the contract if acceptance cannot be replaced', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'evidence-output-set-'));
  try {
    const release = path.join(root, 'release');
    const acceptance = path.join(root, 'acceptance');
    writeDirectoryAtomically(release, { 'openapi.json': 'original' });
    await writeFileAtomically(acceptance, 'not a directory');
    for (const [name, error] of [
      ['../escaped', 'OUTPUT_NAME_INVALID'],
      ['valid.json', 'DELIVERY_UNSAFE_OUTPUT'],
    ] as const) {
      expect(() =>
        writeDirectorySetAtomically([
          { directory: release, files: { 'openapi.json': 'replacement' } },
          { directory: acceptance, files: { [name]: 'next suite' } },
        ]),
      ).toThrow(error);
      expect(readFileSync(path.join(release, 'openapi.json'), 'utf8')).toBe(
        'original',
      );
      expect(readFileSync(acceptance, 'utf8')).toBe('not a directory');
      expect(readdirSync(root).sort()).toEqual(['acceptance', 'release']);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('settles all pending writes before cleanup and rolls back an interrupted asynchronous publication', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'evidence-stage-'));
  try {
    const release = path.join(root, 'release'),
      acceptance = path.join(root, 'acceptance');
    writeDirectoryAtomically(release, { 'openapi.json': 'prior' });
    await writeFileAtomically(acceptance, 'occupied');
    for (const [name, reason] of [
      ['../escaped', 'OUTPUT_NAME_INVALID'],
      ['suite.json', 'DELIVERY_UNSAFE_OUTPUT'],
    ] as const) {
      await expect(
        withStagedDirectories(
          [
            { directory: release, files: { 'openapi.json': 'candidate' } },
            {
              directory: acceptance,
              files: { [name]: 'suite', 'nested/index.json': 'index' },
            },
          ],
          async (swap) => {
            swap();
            return true;
          },
        ),
      ).rejects.toThrow(reason);
      expect(readdirSync(root).sort()).toEqual(['acceptance', 'release']);
      expect(readFileSync(path.join(release, 'openapi.json'), 'utf8')).toBe(
        'prior',
      );
      expect(readFileSync(acceptance, 'utf8')).toBe('occupied');
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
