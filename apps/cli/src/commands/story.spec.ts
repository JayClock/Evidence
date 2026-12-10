import {
  mkdtempSync,
  realpathSync,
  mkdirSync,
  readFileSync,
  rmSync,
  existsSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectModelStories } from '@evidence/model-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeWorkspace, readModelDirectory } from '@evidence/model-io';
import { dispatch } from '../router.js';

vi.mock('@evidence/model-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@evidence/model-core')>();
  return { ...actual, projectModelStories: vi.fn(actual.projectModelStories) };
});
const project = vi.mocked(projectModelStories);

const model = fileURLToPath(
  new URL(
    '../../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    import.meta.url,
  ),
);
let root: string;
let output: string[], errors: string[];
const context = () => ({
  cwd: root,
  stdout: (text: string) => output.push(text),
  stderr: (text: string) => errors.push(text),
  color: true,
});
beforeEach(async () => {
  root = realpathSync(mkdtempSync(path.join(tmpdir(), 'evidence-story-')));
  await initializeWorkspace(root, (await readModelDirectory(model)).document);
  output = [];
  errors = [];
  vi.clearAllMocks();
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('story command dispatch', () => {
  it('projects the declared story as JSON', async () => {
    expect(await dispatch(['story', '--format', 'json'], context())).toBe(0);
    expect(project).toHaveBeenCalledOnce();
    expect(project).toHaveBeenCalledWith(expect.anything(), {
      strict: true,
      allFlows: true,
      targetFlowId: undefined,
      readiness: expect.any(Array),
    });
    expect(JSON.parse(output[0]!)).toMatchObject([{ flowId: 'payment' }]);
    expect(errors).toEqual([]);
  });

  it('rejects invalid formats, missing flows and duplicate options', async () => {
    for (const flags of [
      ['--format', 'yaml'],
      ['--flow', 'non-existing'],
      ['--flow', 'payment', '--flow', 'payment'],
      ['--no-ai'],
    ]) {
      expect(await dispatch(['story', ...flags], context())).toBe(1);
    }
    expect(project).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      strict: true,
      allFlows: true,
      targetFlowId: 'non-existing',
      readiness: expect.any(Array),
    });
    expect(errors.join('\n')).toContain('未找到');
    expect(output).toEqual([]);
  });

  it('does not create or overwrite an export when story projection fails', async () => {
    project.mockImplementationOnce(() => {
      throw new Error('Story projection failed');
    });
    expect(await dispatch(['story', '--export'], context())).toBe(1);
    expect(errors.join('\n')).toContain('Story projection failed');
    expect(existsSync(path.join(root, '.evidence/stories'))).toBe(false);
    expect(output).toEqual([]);
    mkdirSync(path.join(root, '.evidence/stories'));
    const exported = path.join(root, '.evidence/stories/story.md');
    writeFileSync(exported, 'Previous story');
    project.mockImplementationOnce(() => {
      throw new Error('Story projection failed');
    });
    expect(await dispatch(['story', '--export'], context())).toBe(1);
    expect(readFileSync(exported, 'utf8')).toBe('Previous story');
  });

  it('documents defaults without projecting any stories', async () => {
    expect(await dispatch(['story', '--help'], context())).toBe(0);
    expect(output[0]).toContain('Usage: evidence story');
    expect(output[0]).toContain('--workspace');
    expect(output[0]).toContain('default: markdown');
    expect(output[0]).toContain('--compact');
    expect(project).not.toHaveBeenCalled();
  });

  it('exports a requested format relative to cwd without ANSI color', async () => {
    expect(
      await dispatch(['story', '--format', 'text', '--export'], context()),
    ).toBe(0);
    const content = readFileSync(
      path.join(root, '.evidence/stories/story.txt'),
      'utf8',
    );
    expect(content).toContain('payment');
    expect(content).not.toContain('\u001b');
    expect(output).toEqual([
      `业务故事已成功导出至: ${path.join(root, '.evidence/stories/story.txt')}`,
    ]);
  });
});
