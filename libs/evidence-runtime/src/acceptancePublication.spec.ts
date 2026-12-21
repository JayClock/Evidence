import { once } from 'node:events';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import { state } from '@evidence/protocol';
import { fixture, pausePublication } from '../tests/publication.js';
import type { EditorState } from './editor.js';
import { Publication } from './workspaceOwner.js';
import { readWorkspaceSnapshot } from './workspaces.js';

const previous = 'unreviewed-lock';
const changed = 'new-lock-example';
const attempts = ['HEAD /', 'POST /performance-agreements'];

async function setup(inside: boolean) {
  const dir = mkdtempSync(resolve(tmpdir(), 'accept-publication-'));
  const { call, host, notify } = fixture();
  const requests: string[] = [];
  const server = createServer((req, res) => {
    requests.push(req.method + ' ' + req.url);
    res.writeHead(503).end();
  });
  onTestFinished(async () => {
    server.close();
    server.closeAllConnections();
    try {
      await host.shutdown(true);
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const target = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const copy = (name: string) => {
    const root = resolve(dir, name);
    cpSync(
      resolve(
        import.meta.dirname,
        '../../../examples/performance-agreement/.evidence/model',
      ),
      resolve(root, '.evidence/model'),
      { recursive: true },
    );
    return root;
  };
  const root = copy('A');
  const { document } = await readWorkspaceSnapshot(root);
  const roles = [
    ...document.entities.filter((e) => e.category === 'role').map((e) => e.id),
    'role.unauthorized',
  ];
  const profiles = Object.fromEntries(
    ['primary', 'foreign'].map((key) => [
      key,
      Object.fromEntries(roles.map((id) => [id, { token: key }])),
    ]),
  );
  vi.stubEnv('EVIDENCE_ACCEPTANCE_AUTH_PROFILES', JSON.stringify(profiles));
  const rule = document.rules.find((r) => r.id === 'rule.review-before-lock');
  const example = rule?.counterexamples?.[0];
  if (!rule || !example) throw Error('Fixture has no lock counterexample');
  expect(example.id).toBe(previous);
  const open = async (root: string) =>
    state.parse(await call('workspace.open', { root }));
  const save = async ({ sessionId, revision }: EditorState, id: string) => {
    await call('model.apply', {
      sessionId,
      operationId: 'edit',
      expectedRevision: revision,
      operator: 'mutate_rules',
      input: {
        upsert: [
          { ruleId: rule.id, patch: { counterexamples: [{ ...example, id }] } },
        ],
      },
    });
    const saved = state.parse(await call('workspace.flush', { sessionId }));
    expect(saved.persistedRevision).toBe(revision + 1);
    return saved;
  };
  const published = ({ sessionId, revision }: EditorState) =>
    vi.waitFor(
      () => {
        const event = notify.mock.calls
          .map(([e]) => e.params)
          .findLast(
            (e) =>
              e.sessionId === sessionId &&
              e.revision === revision &&
              e.type === 'artifacts',
          );
        expect(event?.data.status).toMatchObject({
          acceptance: { kind: 'synced' },
        });
      },
      { timeout: 16000 },
    );
  const run = async ({ sessionId, revision }: EditorState, taskId: string) => {
    expect(
      await call('acceptance.run', { sessionId, revision, taskId, target }),
    ).toMatchObject({ accepted: true });
  };
  const records = ({ sessionId }: EditorState, taskId: string) =>
    notify.mock.calls
      .map(([e]) => e.params)
      .filter((e) => e.sessionId === sessionId && e.taskId === taskId);
  const terminal = (session: EditorState, taskId: string) =>
    vi.waitFor(
      () => {
        const events = records(session, taskId);
        expect(events).toHaveLength(1);
        return events[0];
      },
      { timeout: 16000 },
    );
  const completed = async (
    session: EditorState,
    taskId: string,
    example: string,
  ) => {
    const result = await terminal(session, taskId);
    expect(result).toMatchObject({
      type: 'completed',
      revision: session.revision,
      data: {
        passed: false,
        input: {
          executedSide: 'current',
          current: {
            sourceDigest: session.sourceDigest,
            contractMode: 'published',
          },
        },
      },
    });
    expect(JSON.stringify(result.data.suites)).toContain(example);
    expect(JSON.stringify(result.data.suites)).not.toContain(previous);
    expect(requests.splice(0)).toEqual(attempts);
  };
  const initial = await open(root);
  await published(initial);
  const barrier = pausePublication(inside);
  // Vitest runs finish hooks in reverse order. Never drain a paused host.
  onTestFinished(barrier.resume);
  const a = await save(initial, changed);
  await barrier.reached;
  const other = async () => {
    const b = await save(await open(copy('B')), 'independent-example');
    await published(b);
    await run(b, 'other');
    await completed(b, 'other', 'independent-example');
  };
  return {
    a,
    root,
    call,
    open,
    published,
    run,
    records,
    terminal,
    completed,
    requests,
    other,
    resume: barrier.resume,
  };
}

it('rejects the previous suite before a swap and runs only fresh inputs after detach and reattach', async () => {
  const t = await setup(false);
  await t.run(t.a, 'check');
  await expect(t.terminal(t.a, 'check')).resolves.toMatchObject({
    type: 'failed',
    revision: 1,
    data: { code: 'ACCEPTANCE_INPUT_STALE' },
  });
  expect(t.requests).toEqual([]);
  await t.other();
  const sessionId = t.a.sessionId;
  await t.call('workspace.detach', { sessionId });
  const next = await t.open(t.root);
  expect(next.sessionId).not.toBe(sessionId);
  expect(next.sourceDigest).toBe(t.a.sourceDigest);
  expect(next.revision).toBe(0);
  await expect(
    t.call('events.resume', { sessionId, after: 0 }),
  ).rejects.toThrow('SESSION_CLOSED');
  t.resume();
  await t.published(next);
  expect(t.requests).toEqual([]);
  expect(t.records(next, 'check')).toEqual([]);
  const profiles = process.env.EVIDENCE_ACCEPTANCE_AUTH_PROFILES;
  vi.stubEnv('EVIDENCE_ACCEPTANCE_AUTH_PROFILES', undefined);
  await t.run(next, 'missing-identity');
  await expect(t.terminal(next, 'missing-identity')).resolves.toMatchObject({
    type: 'failed',
    data: { code: 'ACCEPTANCE_INPUT_MISSING' },
  });
  expect(t.requests).toEqual([]);
  vi.stubEnv('EVIDENCE_ACCEPTANCE_AUTH_PROFILES', profiles);
  await t.run(next, 'check');
  await t.completed(next, 'check', changed);
  expect(t.records(t.a, 'check')).toHaveLength(1);
}, 50000);

it('blocks acceptance sampling during the swap, keeps B usable and cancels without an HTTP retry', async () => {
  const t = await setup(true);
  const reads = vi.spyOn(Publication.prototype, 'read');
  await t.run(t.a, 'waiting');
  await t.run(t.a, 'cancelled');
  expect(reads).toHaveBeenCalledTimes(2);
  const owner = reads.mock.contexts[0];
  expect(reads.mock.contexts[1]).toBe(owner);
  await expect(
    t.call('task.cancel', { sessionId: t.a.sessionId, taskId: 'cancelled' }),
  ).resolves.toMatchObject({ accepted: true });
  await t.other();
  expect(t.records(t.a, 'waiting')).toEqual([]);
  t.resume();
  await expect(t.terminal(t.a, 'cancelled')).resolves.toMatchObject({
    type: 'cancelled',
  });
  await t.completed(t.a, 'waiting', changed);
  // The uncancelled task must revalidate against A's generation before HTTP.
  expect(
    reads.mock.contexts.filter((context) => context === owner),
  ).toHaveLength(3);
}, 50000);
