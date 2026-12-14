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
