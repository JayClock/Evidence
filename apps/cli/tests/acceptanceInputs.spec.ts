import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { VERSION } from '@evidence/protocol';
import { readModelDirectory } from '@evidence/model-io';
import { expect, it } from 'vitest';
import { cli, start } from './workspaceServer.js';

it('distinguishes a saved rule from the previously exported counterexample over CLI and RPC', async () => {
  const dir = mkdtempSync(resolve(tmpdir(), 'accept-inputs-'));
  const root = resolve(dir, 'RPC');
  const model = resolve(root, '.evidence/model');
  cpSync(
    resolve(
      import.meta.dirname,
      '../../../examples/performance-agreement/.evidence/model',
    ),
    model,
    { recursive: true },
  );
  const { document } = await readModelDirectory(model);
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
  const env = {
    ...process.env,
    HOME: dir,
    USERPROFILE: dir,
    EVIDENCE_ACCEPTANCE_AUTH_PROFILES: JSON.stringify(profiles),
  };
  const requests: string[] = [];
  const server = createServer((req, res) => {
    requests.push(req.method + ' ' + req.url);
    res.writeHead(503).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const target = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const { call, terminal, close } = start(undefined, undefined, env);
  try {
    await call('initialize', { version: VERSION });
    const { sessionId } = await call('workspace.open', { root });
    const publish = (revision: number) =>
      call('delivery.export', {
        sessionId,
        expectedRevision: revision,
        operationId: 'publish-' + revision,
      });
    const verify = async (revision: number) =>
      (await call('delivery.verify', { sessionId, revision, strict: true }))
        .data;
    await publish(0);
    expect(await verify(0)).toMatchObject({ valid: true });
    const rule = JSON.parse(
      readFileSync(
        resolve(model, 'rules/rule--review-before-lock.json'),
        'utf8',
      ),
    );
    const previous = 'unreviewed-lock',
      changed = 'new-unreviewed-example';
    expect(rule.counterexamples[0].id).toBe(previous);
    rule.counterexamples[0].id = changed;
    await call('model.apply', {
      sessionId,
      operationId: 'edit',
      expectedRevision: 0,
      operator: 'mutate_rules',
      input: {
        upsert: [
          { ruleId: rule.id, patch: { counterexamples: rule.counterexamples } },
        ],
      },
    });
    const saved = await call('workspace.flush', { sessionId });
    expect(saved.persistedRevision).toBe(1);
    expect(await verify(1)).toMatchObject({
      valid: false,
      differences: expect.arrayContaining([
        expect.objectContaining({
          path: '.evidence/acceptance/evidence-acceptance.json',
        }),
      ]),
    });
    const rpc = async (taskId: string) => {
      const params = { sessionId, taskId, revision: 1, target };
      expect(await call('acceptance.run', params)).toMatchObject({
        accepted: true,
      });
      const result = await terminal(taskId);
      expect(result.revision).toBe(1);
      return result;
    };
    const command = async (name: string) => {
      const cwd = resolve(dir, name);
      cpSync(root, cwd, { recursive: true });
      return new Promise<string>((ok, fail) =>
        execFile(
          process.execPath,
          [cli, 'test', '--target', target, '--json'],
          { cwd, env, timeout: 25000, maxBuffer: 4 * 1024 * 1024 },
          (error, stdout, stderr) => {
            if (error?.code !== 1)
              fail(Error(stderr || 'Expected a failed verification'));
            else ok(stdout);
          },
        ),
      );
    };
    const attempted = ['HEAD /', 'POST /performance-agreements'];
    const stale = await rpc('stale');
    expect(stale.type).toBe('completed');
    expect(JSON.stringify(stale.data)).toContain(previous);
    expect(requests.splice(0)).toEqual(attempted);
    expect(await command('old')).toContain(previous);
    expect(requests.splice(0)).toEqual(attempted);
    await publish(1);
    expect(await verify(1)).toMatchObject({ valid: true });
    const fresh = await rpc('fresh');
    expect(fresh.type).toBe('completed');
    expect(fresh.data.passed).toBe(false);
    expect(JSON.stringify(fresh.data)).toContain(changed);
    expect(JSON.stringify(fresh.data)).not.toContain(previous);
    expect(requests.splice(0)).toEqual(attempted);
    const output = await command('new');
    expect(output).toContain(changed);
    expect(output).not.toContain(previous);
    expect(requests.splice(0)).toEqual(attempted);
  } finally {
    server.close();
    server.closeAllConnections();
    try {
      await close();
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  }
}, 45000);
