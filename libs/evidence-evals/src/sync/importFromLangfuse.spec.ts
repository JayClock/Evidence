import { createServer } from 'node:http';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { importFromLangfuse } from './importFromLangfuse.js';

it.each([false, true])(
  'imports tagged and zero-score turns once, with explicit review and no raw snapshots (legacy=%s)',
  async (legacy) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'evidence-import-'));
    const requests: URL[] = [];
    const observations = (id: string) => [
      {
        id: 'tool2',
        name: 'execute_tool run_sensors',
        startTime: '2026-01-02',
        output: 'private result',
      },
      {
        id: 'root',
        name: 'invoke_agent evidence-pi',
        input: id === 'tagged' ? '请核对 user@example.com 的条款。' : null,
      },
      {
        id: 'tool1',
        name: 'execute_tool apply_model_patch',
        startTime: '2026-01-01',
        input: 'private tool arguments',
      },
      {
        id: 'signal',
        name: 'evidence.feedback',
        metadata: { attributes: { 'evidence.feedback.kind': 'undo_ai_write' } },
      },
    ];
    const server = createServer((req, res) => {
      const u = new URL(req.url ?? '', 'http://localhost');
      requests.push(u);
      if (
        req.headers.authorization !==
        'Basic ' + Buffer.from('fixture:fixture').toString('base64')
      ) {
        res.writeHead(401);
        res.end();
        return;
      }
      const page = (data: unknown[], meta = {}) =>
        res.end(JSON.stringify({ data, meta }));
      switch (u.pathname) {
        case '/api/public/v3/scores':
          if (legacy) {
            res.writeHead(404);
            res.end();
            return;
          }
          return page([
            {
              value: 0,
              subject: { kind: 'observation', id: 'span', traceId: 'scored' },
            },
          ]);
        case '/api/public/v2/scores':
          return page([{ value: 0, traceId: 'scored' }], { totalPages: 1 });
        case '/api/public/traces':
          return page([{ id: 'tagged' }], { totalPages: 1 });
        case '/api/public/v2/observations': {
          const id = u.searchParams.get('traceId');
          if (id)
            return page(observations(id).map((o) => ({ ...o, traceId: id })));
          return u.searchParams.has('cursor')
            ? page([{ traceId: 'tagged' }, { traceId: 'scored' }])
            : page([], { cursor: 'next' });
        }
        default:
          return res.end(
            JSON.stringify({
              observations: observations(u.pathname.split('/').at(-1) ?? ''),
            }),
          );
      }
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const env = {
      LANGFUSE_PUBLIC_KEY: 'fixture',
      LANGFUSE_SECRET_KEY: 'fixture',
      LANGFUSE_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    };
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
          });
          expect(draft.metadata.observed).toMatchObject({
            tools: ['apply_model_patch', 'run_sensors'],
            feedback: ['undo_ai_write'],
          });
          return draft;
        }),
      );
      expect(
        drafts.find((d) => !d.metadata.needsRequest)?.vars.request,
      ).toContain('[redacted]');
      expect(drafts.some((d) => d.metadata.needsRequest)).toBe(true);
      const edited = path.join(directory, files[0]);
      await writeFile(edited, 'human-reviewed');
      expect((await importFromLangfuse({ directory, env })).existing).toBe(2);
      expect(await readFile(edited, 'utf8')).toBe('human-reviewed');
      expect(requests.some((u) => u.searchParams.get('value') === '0')).toBe(
        true,
      );
    } finally {
      server.closeAllConnections();
      await new Promise<void>((r) => server.close(() => r()));
      await rm(directory, { recursive: true, force: true });
    }
  },
);
