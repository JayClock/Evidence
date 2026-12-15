import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';
import { expect, it, vi } from 'vitest';
import { ToolErrorGuard } from './toolErrorGuard.js';

it('short-circuits thrown validation errors and reopens after a corrected shape succeeds', async () => {
  const guard = new ToolErrorGuard();
  const invalid = vi.fn(async () => {
    throw new McpError(
      ErrorCode.InvalidParams,
      'Remove the unsupported field.',
    );
  });
  const run = () =>
    guard.run('focus', { unsupported: true }, undefined, invalid);
  await expect(run()).rejects.toThrow('Remove the unsupported field.');
  await expect(run()).rejects.toThrow('[HARNESS_GUARD]');
  await expect(run()).resolves.toMatchObject({
    isError: true,
    content: [{ text: expect.stringContaining('[HARNESS_CIRCUIT_OPEN]') }],
  });
  expect(invalid).toHaveBeenCalledTimes(2);

  const resolved = { content: [], details: undefined };
  await expect(
    guard.run('focus', {}, undefined, async () => resolved),
  ).resolves.toBe(resolved);
  await expect(run()).rejects.toBeInstanceOf(McpError);
  expect(invalid).toHaveBeenCalledTimes(3);
});

it('passes through repeated transient failures and business gate results', async () => {
  const guard = new ToolErrorGuard();
  const timedOut = vi.fn(async () => {
    throw new McpError(ErrorCode.RequestTimeout, 'Request timed out.');
  });
  const blocked = {
    content: [{ type: 'text' as const, text: 'ASSUMPTION_UNRESOLVED' }],
    details: undefined,
  };
  const report = vi.fn(async () => blocked);
  for (let i = 0; i < 3; i++) {
    await expect(
      guard.run('focus', {}, undefined, timedOut),
    ).rejects.toBeInstanceOf(McpError);
    await expect(guard.run('run_sensors', {}, undefined, report)).resolves.toBe(
      blocked,
    );
  }
  expect(timedOut).toHaveBeenCalledTimes(3);
  expect(report).toHaveBeenCalledTimes(3);
});

it('distinguishes targets and field paths in batch validation failures', async () => {
  const guard = new ToolErrorGuard();
  const call = vi.fn(async () => {
    throw new McpError(ErrorCode.InvalidParams, 'Invalid arguments');
  });
  const run = (ref: string, name: string) =>
    guard.run(
      'upsert_entities',
      {
        entities: [
          {
            ref,
            attributes: {
              upsert: [{ attributeName: name, patch: { required: true } }],
            },
          },
        ],
      },
      undefined,
      call,
    );
  await expect(run('evidence.a', 'amount')).rejects.toThrow(
    'Invalid arguments',
  );
  await expect(run('evidence.a', 'amount')).rejects.toThrow('[HARNESS_GUARD]');
  await expect(run('evidence.a', 'amount')).resolves.toMatchObject({
    isError: true,
  });
  await expect(run('evidence.a', 'date')).rejects.toThrow('Invalid arguments');
  await expect(run('evidence.b', 'amount')).rejects.toThrow(
    'Invalid arguments',
  );
  expect(call).toHaveBeenCalledTimes(4);
});

it('blocks duplicate retries for one evidence trace and still accepts another anchor', async () => {
  const guard = new ToolErrorGuard();
  const invalid = vi.fn(async () => {
    throw new McpError(ErrorCode.InvalidParams, 'Invalid arguments');
  });
  const run = (anchorEvidenceRef: string) =>
    guard.run(
      'trace_evidence',
      { anchorEvidenceRef, tracesTo: [{ targetRef: 'evidence.receipt' }] },
      undefined,
      invalid,
    );
  await expect(run('evidence.payment')).rejects.toThrow('Invalid arguments');
  await expect(run('evidence.payment')).rejects.toThrow('[HARNESS_GUARD]');
  await expect(run('evidence.payment')).resolves.toMatchObject({
    isError: true,
    content: [{ text: expect.stringContaining('[HARNESS_CIRCUIT_OPEN]') }],
  });
  await expect(run('evidence.delivery')).rejects.toThrow('Invalid arguments');
  expect(invalid).toHaveBeenCalledTimes(3);
});
