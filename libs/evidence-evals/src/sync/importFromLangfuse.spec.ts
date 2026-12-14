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
  const dumpDirectory = await mkdtemp(path.join(tmpdir(), 'evidence-dumps-'));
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
          projectId: 'project',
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
    expect(await importFromLangfuse({ directory, dumpDirectory, env })).toEqual(
      {
        dumped: 2,
        created: 2,
        existing: 0,
        skipped: 0,
      },
    );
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
        expect(draft.metadata.langfuseUrl).toBe(
          `https://example.test/project/project/traces/${draft.metadata.sourceTraceId}`,
        );
        expect(
          await readFile(
            path.join(dumpDirectory, `${draft.metadata.sourceTraceId}.json`),
            'utf8',
          ),
        ).toContain('private tool arguments');
        expect(draft.metadata.summary).toMatchObject({
          toolCount: 1,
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
    expect(
      (await importFromLangfuse({ directory, dumpDirectory, env })).existing,
    ).toBe(2);
    expect(await readFile(edited, 'utf8')).toBe('human-reviewed');
    expect(sdk.scores).toHaveBeenCalledWith(
      expect.objectContaining({ value: '0' }),
      expect.any(Object),
    );
  } finally {
    await rm(dumpDirectory, { recursive: true, force: true });
    await rm(directory, { recursive: true, force: true });
  }
});

it('does not create drafts for empty pages and propagates API failures', async () => {
  expect(await importFromLangfuse({ env })).toEqual({
    dumped: 0,
    created: 0,
    existing: 0,
    skipped: 0,
  });
  sdk.scores.mockRejectedValue(new Error('unauthorized'));
  await expect(importFromLangfuse({ env })).rejects.toThrow('unauthorized');
  expect(sdk.observations).toHaveBeenCalledOnce();
});

it('loads a single trace or chronological session, with generation fallback and example metadata', async () => {
  const tmp = await mkdtemp(path.join(tmpdir(), 'evidence-session-'));
  const options = {
    env,
    directory: path.join(tmp, 'cases'),
    dumpDirectory: path.join(tmp, 'traces'),
  };
  sdk.observations.mockImplementation(async ({ traceId, sessionId }) => {
    if (sessionId) return page([{ traceId: 'later' }, { traceId: 'first' }]);
    const startTime = traceId === 'later' ? '2026-01-02' : '2026-01-01';
    return page([
      {
        name: 'invoke_agent evidence-pi',
        projectId: 'pid',
        startTime,
        input: '',
        metadata: { 'attributes.evidence.workspace_example': 'commodity-rfp' },
      },
      {
        type: 'GENERATION',
        name: 'generate-model-response',
        startTime,
        input: JSON.stringify([
          {
            role: 'user',
            parts: [
              {
                type: 'text',
                content: `【选区上下文】在 Evidence 画布中问询和建模。\n\n${traceId}`,
              },
            ],
          },
        ]),
        output: {
          password: 'sensitive',
          privateKey: 'sensitive',
          apiToken: 'sensitive',
        },
        usageDetails: { total: 27 },
      },
    ]);
  });
  try {
    await importFromLangfuse({ ...options, traceId: 'first', dumpOnly: true });
    expect(await readdir(tmp)).toEqual(['traces']);
    expect(
      await readFile(path.join(options.dumpDirectory, 'first.json'), 'utf8'),
    ).not.toContain('sensitive');
    await importFromLangfuse({ ...options, sessionId: 'session' });
    const [draft] = parse(
      await readFile(path.join(options.directory, 'later.yaml'), 'utf8'),
    );
    expect(draft.vars).toMatchObject({
      request: 'first',
      turns: ['later'],
      example: 'commodity-rfp',
    });
    expect(draft.vars.document).toBeUndefined();
    expect(draft.metadata).toMatchObject({
      needsRequest: false,
      summary: { totalTokens: 27 },
    });
    expect(sdk.scores).not.toHaveBeenCalled();
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

it('dumps complete standalone hardening observations and preserves span timestamps', async () => {
  const tmp = await mkdtemp(path.join(tmpdir(), 'evidence-hardening-trace-'));
  try {
    const stamp = '2026-12-14T12:30:12.500Z';
    const id = '123456789012abcdef';
    sdk.observations.mockResolvedValue(
      page([
        {
          id,
          startTime: stamp,
          endTime: stamp,
          projectId: 'pid',
          name: 'generate-story-hardening-patch',
          type: 'GENERATION',
          input: { scope: 'x'.repeat(3900), authorization: 'private' },
          usageDetails: { input: 12, output: 2 },
          latency: 0.25,
        },
      ]),
    );
    const options = { traceId: 'abc', env, dumpDirectory: tmp, directory: tmp };
    await importFromLangfuse(options);
    const {
      observations: [root],
    } = JSON.parse(await readFile(path.join(tmp, 'abc.json'), 'utf8'));
    expect(root).toMatchObject({
      id,
      startTime: stamp,
      input: { authorization: '[redacted]', scope: 'x'.repeat(3900) },
    });
    const text = await readFile(path.join(tmp, 'abc.yaml'), 'utf8');
    expect(text).not.toContain('xxxx');
    expect(parse(text)[0].metadata).toMatchObject({
      mode: 'l2-hardening',
      needsRequest: true,
      summary: { totalTokens: 14, latencyMs: 250 },
    });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
