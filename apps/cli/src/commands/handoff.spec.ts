import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { initializeWorkspace, workspacePaths } from '@evidence/model-io';
import { deliverWorkspace } from '@evidence/runtime/delivery';
import { digestBytes, prettyCanonicalJson } from '@evidence/schema';
import { dispatch } from '../router.js';

let root: string;
let project: string;
let stdout: string[];
let stderr: string[];

beforeEach(async () => {
  root = realpathSync(mkdtempSync(path.join(tmpdir(), 'evidence-handoff-')));
  project = path.join(root, 'project');
  mkdirSync(project);
  stdout = [];
  stderr = [];
  const story = createPaymentStory();
  story.steps.length = 1;
  story.steps[0]!.asOf = '2026-03-31T10:00:00Z';
  story.steps[0]!.values = { quantity: 5 };
  const model = createProcurementModel();
  model.stories = [story];
  await initializeWorkspace(project, model, {
    delivery: { auth: { scheme: 'header' } },
  });
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function handoff(sliceKey: string, out: string) {
  return dispatch(
    ['handoff', sliceKey, '--workspace', 'project', '--out', out],
    {
      cwd: root,
      color: false,
      stdout: (message) => stdout.push(message),
      stderr: (message) => stderr.push(message),
    },
  );
}

async function publish() {
  await deliverWorkspace(project, { tests: true });
  const workspace = workspacePaths(project);
  const implementation = path.join(workspace.delivery, 'implementation');
  const manifest: {
    data: { slices: { sliceKey: string; file: string; coverage: string }[] };
  } = JSON.parse(
    readFileSync(path.join(implementation, 'manifest.json'), 'utf8'),
  );
  const slice = manifest.data.slices.find(
    ({ coverage }) => coverage === 'exercised',
  )!;
  return {
    workspace,
    sliceKey: slice.sliceKey,
    cardFile: path.join(implementation, slice.file),
  };
}

it('exports the verified card into a new collection and preserves existing output and source paths', async () => {
  const { workspace, sliceKey, cardFile } = await publish();
  const card = readFileSync(cardFile);
  const output = path.join(root, 'handoffs', 'signing');
  expect(await handoff(sliceKey, 'handoffs/signing')).toBe(0);
  expect(stdout).toEqual([output]);
  expect(readFileSync(path.join(output, 'slice.json'))).toEqual(card);
  expect(readFileSync(path.join(output, 'README.md'), 'utf8')).toContain(
    'bru run',
  );
  expect(readFileSync(path.join(output, 'environments/test.bru'))).toEqual(
    readFileSync(path.join(workspace.acceptance, 'environments/test.bru')),
  );
  expect(existsSync(path.join(output, 'bruno-tool-binding.json'))).toBe(false);

  const handwritten = path.join(root, 'handwritten');
  mkdirSync(handwritten);
  const file = path.join(handwritten, 'README.md');
  writeFileSync(file, 'keep these notes\n');
  expect(await handoff(sliceKey, handwritten)).toBe(1);
  expect(stderr.join('\n')).toContain('HANDOFF_OUTPUT_EXISTS');
  expect(readFileSync(file, 'utf8')).toBe('keep these notes\n');
  expect(existsSync(path.join(handwritten, 'slice.json'))).toBe(false);

  const alias = path.join(root, 'model-alias');
  symlinkSync(workspace.model, alias, 'junction');
  expect(await handoff(sliceKey, path.join(alias, 'handoff'))).toBe(1);
  expect(stderr.join('\n')).toContain('HANDOFF_OUTPUT_MANAGED');
  expect(existsSync(path.join(workspace.model, 'handoff'))).toBe(false);
  expect(readFileSync(cardFile)).toEqual(card);
});

it('refuses an unpublished workspace without writing handoff or acceptance files', async () => {
  const sliceKey = `cap-sign-${'0'.repeat(64)}`;
  expect(await handoff(sliceKey, 'handoff')).toBe(1);
  expect(stderr.join('\n')).toContain('HANDOFF_PUBLICATION');
  expect(existsSync(path.join(root, 'handoff'))).toBe(false);
  expect(
    existsSync(
      path.join(workspacePaths(project).acceptance, 'bruno-tool-binding.json'),
    ),
  ).toBe(false);
});

it('refuses a changed prefix command even when the acceptance file digest agrees', async () => {
  const { workspace, sliceKey } = await publish();
  const filename = 'bruno-tool-binding.json';
  const bindingPath = path.join(workspace.acceptance, filename);
  const binding: {
    data: {
      bySlice: Record<string, { prefixCommands: Record<string, string> }>;
    };
  } = JSON.parse(readFileSync(bindingPath, 'utf8'));
  const { prefixCommands } = binding.data.bySlice[sliceKey]!;
  const key = Object.keys(prefixCommands)[0]!;
  const command = prefixCommands[key]!;
  prefixCommands[key] = command.replace(' --bail', '');
  expect(prefixCommands[key]).not.toBe(command);
  const altered = prettyCanonicalJson(binding);
  writeFileSync(bindingPath, altered);
  const digestFile = path.join(
    workspace.acceptance,
    'evidence-output-digests.json',
  );
  const digests: Record<string, string> = JSON.parse(
    readFileSync(digestFile, 'utf8'),
  );
  digests[filename] = digestBytes(altered);
  writeFileSync(digestFile, prettyCanonicalJson(digests));

  expect(await handoff(sliceKey, 'handoff')).toBe(1);
  expect(stderr.join('\n')).toContain('HANDOFF_PUBLICATION');
  expect(stderr.join('\n')).toContain(filename);
  expect(existsSync(path.join(root, 'handoff'))).toBe(false);
  expect(readFileSync(bindingPath, 'utf8')).toBe(altered);
});
