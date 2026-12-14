import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { beforeEach, expect, it, vi } from 'vitest';
import { importFromLangfuse } from './importFromLangfuse.js';

const sdk = vi.hoisted(() => ({ observations: vi.fn(), scores: vi.fn() }));
vi.mock('@langfuse/client', () => ({
  LangfuseClient: class {
    api = {
      observations: { getMany: sdk.observations },
      scores: { getMany: sdk.scores },
    };
  },
}));
const env = {
  LANGFUSE_PUBLIC_KEY: 'fixture',
  LANGFUSE_SECRET_KEY: 'fixture',
  LANGFUSE_BASE_URL: 'https://example.test',
};
const page = (data: unknown[], cursor?: string) => ({ data, meta: { cursor } });
beforeEach(() => {
  sdk.scores.mockReset().mockResolvedValue(page([]));
  sdk.observations.mockReset().mockResolvedValue(page([]));
});

it('imports tagged and zero-score turns exactly once, without raw snapshots or secrets', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'evidence-import-'));
  sdk.scores.mockResolvedValue(
    page([
      {
        value: 0,
        subject: { kind: 'observation', id: 'span', traceId: 'scored' },
      },
    ]),
  );
  sdk.observations.mockImplementation(async ({ traceId, cursor }) => {
    if (!traceId)
      return cursor
        ? page([{ traceId: 'tagged' }, { traceId: 'scored' }])
        : page([], 'next');
    if (cursor)
      return page([
        {
          name: 'evidence.feedback',
          startTime: '2026-01-03',
          metadata: {
            attributes: { 'evidence.feedback.kind': 'undo_ai_write' },
          },
        },
      ]);
    return page(
      [
        {
          name: 'execute_tool run_sensors',
          startTime: '2026-01-02',
          output: 'private result',
        },
        {
          name: 'invoke_agent evidence-pi',
          startTime: '2025-12-31',
          input:
            traceId === 'tagged' ? '请核对 user@example.com 的条款。' : null,
        },
        // Historical traces may reference a retired tool; do not import its name.
        {
          name: 'execute_tool apply_model_patch',
          startTime: '2026-01-01',
          input: 'private tool arguments',
        },
      ],
      'detail',
    );
  });
  try {
    expect(await importFromLangfuse({ directory, env })).toEqual({
      created: 2,
      existing: 0,
      skipped: 0,
    });
    const files = await readdir(directory);
    expect(files).toHaveLength(2);
    const drafts = await Promise.all(
      files.map(async (file) => {
        const text = await readFile(path.join(directory, file), 'utf8');
        expect(text).not.toMatch(
          /user@example|private result|private tool arguments/,
        );
        const [draft] = parse(text);
        expect(draft.vars.document).toMatchObject({
          entities: [],
          relationships: [],
          rules: [],
          stories: [],
          readStories: [],
          journeys: [],
        });
        expect(draft.metadata.observed).toMatchObject({
          tools: ['run_sensors'],
          feedback: ['undo_ai_write'],
        });
        return draft;
      }),
    );
    expect(
      drafts.find((d) => !d.metadata.needsRequest)?.vars.request,
    ).toContain('[redacted]');
    expect(drafts.some((d) => d.metadata.needsRequest)).toBe(true);
    const edited = path.join(directory, files[0]!);
    await writeFile(edited, 'human-reviewed');
    expect((await importFromLangfuse({ directory, env })).existing).toBe(2);
    expect(await readFile(edited, 'utf8')).toBe('human-reviewed');
    expect(sdk.scores).toHaveBeenCalledWith(
      expect.objectContaining({ value: '0' }),
      expect.any(Object),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('does not create drafts for empty pages and propagates API failures', async () => {
  expect(await importFromLangfuse({ env })).toEqual({
    created: 0,
    existing: 0,
    skipped: 0,
  });
  sdk.scores.mockRejectedValue(new Error('unauthorized'));
  await expect(importFromLangfuse({ env })).rejects.toThrow('unauthorized');
  expect(sdk.observations).toHaveBeenCalledOnce();
});
