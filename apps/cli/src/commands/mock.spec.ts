import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { initializeWorkspace, readModelRoot } from '@evidence/model-io';
import { expect, it } from 'vitest';
import { dispatch } from '../router.js';

it('serves only a current HTTP publication, releases its port and leaves no report', async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'evidence-cli-mock-'));
  const output: string[] = [];
  const errors: string[] = [];
  const context = {
    cwd,
    color: false,
    stdout: (text: string) => output.push(text),
    stderr: (text: string) => errors.push(text),
  };
  const args = [
    'mock',
    '--workspace',
    '.',
    '--flow',
    'direct-order',
    '--port',
    '0',
  ];
  try {
    const { document } = await readModelRoot(
      path.resolve(
        import.meta.dirname,
        '../../../../examples/commodity-rfp/.evidence/model',
      ),
    );
    const workspace = await initializeWorkspace(cwd, document, {
      delivery: { development: { mock: ['http'] } },
    });
    expect(await dispatch(args, context)).toBe(1);
    expect(errors.pop()).toContain('evidence export');
    expect(
      await dispatch(['export', '--no-github'], context),
      errors.join('\n'),
    ).toBe(0);
    expect(output.join('\n')).toMatch(/Replayable flows .*direct-order/);
    expect(output.join('\n')).toContain('evidence mock --flow');
    const signals = new Set(process.listeners('SIGTERM'));
    const interrupts = process.listenerCount('SIGINT');
    const ready = Promise.withResolvers<string>();
    const result = dispatch(args, { ...context, stdout: ready.resolve });
    const startup = await Promise.race([ready.promise, result]);
    expect(typeof startup, errors.join('\n')).toBe('string');
    const address = String(startup).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    try {
      expect(startup).toContain('X-Evidence-Mock: 1');
      expect(startup).toContain('direct-order');
      expect(address).toBeDefined();
      const response = await fetch(`${address}/commodity-orders`);
      expect(response.status).toBe(400);
      expect(response.headers.get('x-evidence-mock')).toBe('1');
      const occupied = [...args.slice(0, -1), new URL(address!).port];
      expect(await dispatch(occupied, context)).toBe(1);
      expect(errors.pop()).toContain('EADDRINUSE');
    } finally {
      // Only invoke this command's listener. Other tests share the worker.
      const terminate = process
        .listeners('SIGTERM')
        .find((fn) => !signals.has(fn));
      terminate!('SIGTERM');
      expect(await result).toBe(143);
    }
    expect(process.listenerCount('SIGINT')).toBe(interrupts);
    expect(process.listenerCount('SIGTERM')).toBe(signals.size);
    await expect(fetch(address!)).rejects.toThrow();
    expect(
      existsSync(path.join(cwd, '.evidence/reports/acceptance.json')),
    ).toBe(false);
    writeFileSync(
      path.join(workspace.delivery, 'development/mock/scenarios.json'),
      '{}',
    );
    expect(await dispatch(args, context)).toBe(1);
    expect(errors.pop()).toContain('evidence export');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
