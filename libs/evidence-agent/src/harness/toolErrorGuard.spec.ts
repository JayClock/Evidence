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

it('blocks legacy reference guesses but not a corrected operation shape', async () => {
  const guard = new ToolErrorGuard();
  const invalid = vi.fn(async (id: string) => ({
    isError: true,
    content: [
      { type: 'text' as const, text: `算子提交被拒绝：找不到关系 ${id}。` },
    ],
    details: undefined,
  }));
  for (const relationshipId of ['auto', 'made-up', 'another']) {
    await guard.run(
      'upsert_relationships',
      { relationships: [{ relationshipId }] },
      undefined,
      () => invalid(relationshipId),
    );
  }
  expect(invalid).toHaveBeenCalledTimes(2);
  const create = vi.fn(async () => ({ content: [], details: undefined }));
  await guard.run(
    'upsert_relationships',
    {
      relationships: [
        { kind: 'references', sourceRef: 'first', targetRef: 'second' },
      ],
    },
    undefined,
    create,
  );
  expect(create).toHaveBeenCalledOnce();
});

it.each([
  ['inspect_story', 'flow', 'payment', 'get_focus_context'],
  ['upsert_entities', 'entity', 'evidence.contract', 'get_focus_context'],
  ['inspect_story', 'flow', 'payment', 'get_modeling_bootstrap_context'],
  [
    'upsert_entities',
    'entity',
    'evidence.contract',
    'get_modeling_bootstrap_context',
  ],
] as const)(
  'reopens %s for a verified %s reference %s from %s',
  async (operation, kind, actual, lookup) => {
    const guard = new ToolErrorGuard();
    const run = (ref: string) =>
      guard.run(
        operation,
        kind === 'flow' ? { storyId: ref } : { entities: [{ ref }] },
        undefined,
        async () => ({
          isError: ref !== actual,
          content: [],
          details:
            ref === actual
              ? undefined
              : {
                  error: {
                    code: `${kind}.notFound`,
                    reason: 'not_found',
                    operation,
                    target: { kind, reference: ref },
                    message: 'Missing reference',
                    actions: [],
                  },
                },
        }),
        { server: 'local', operation, readOnly: kind === 'flow' },
      );
    await run('wrong');
    await run('another');
    expect((await run(actual)).isError).toBe(true);
    const focus = {
      entity: { key: 'evidence.contract' },
      storyCandidates: [{ type: 'story', storyId: 'payment' }],
    };
    const model = {
      entities: [focus.entity],
      stories: [{ type: 'story', id: 'payment' }],
    };
    const text = JSON.stringify(
      lookup === 'get_focus_context' ? focus : { model },
    );
    for (const server of ['other', 'local']) {
      await guard.run(
        lookup,
        {},
        undefined,
        async () => ({
          details: undefined,
          content: [{ type: 'text' as const, text }],
        }),
        { server, operation: lookup, readOnly: true },
      );
      if (server === 'other') expect((await run(actual)).isError).toBe(true);
    }
    expect(await run('guess')).toMatchObject({
      details: { error: { code: 'agent.retry_limit' } },
    });
    expect((await run(actual)).isError).toBe(false);
  },
);
it('keeps reads parallel and ignores cancellations and temporary failures for the retry budget', async () => {
  const guard = new ToolErrorGuard();
  const scope = {
    server: 'fixture',
    operation: 'inspect_story',
    readOnly: true,
  };
  const answer = Promise.withResolvers<void>();
  const invalid = vi.fn(async () => {
    await answer.promise;
    return {
      isError: true,
      content: [{ type: 'text' as const, text: 'No such story' }],
      details: {
        error: {
          code: 'story.notFound',
          reason: 'not_found',
          operation: scope.operation,
          target: { kind: 'story', reference: 'missing', path: ['storyId'] },
          message: 'No such story',
          actions: [],
        },
      },
    };
  });
  const missing = () =>
    guard.run(
      scope.operation,
      { storyId: 'missing' },
      undefined,
      invalid,
      scope,
    );
  const pending = [missing(), missing(), missing()];
  expect(invalid).toHaveBeenCalledTimes(3);
  answer.resolve();
  await Promise.all(pending);
  await missing();
  expect(invalid).toHaveBeenCalledTimes(4);
  expect(await missing()).toMatchObject({
    details: { error: { code: 'agent.retry_limit' } },
  });
  expect(invalid).toHaveBeenCalledTimes(4);

  guard.resetTurn();
  const temporary = vi.fn(async () => ({
    isError: true,
    content: [{ type: 'text' as const, text: 'Invalid arguments' }],
    details: {
      error: {
        code: 'service.timeout',
        reason: 'temporary_failure',
        operation: scope.operation,
        message: 'Invalid arguments',
        actions: [],
      },
    },
  }));
  for (let i = 0; i < 3; i++) {
    await guard.run(
      scope.operation,
      { storyId: 'missing' },
      undefined,
      temporary,
      scope,
    );
  }
  expect(temporary).toHaveBeenCalledTimes(3);

  const controller = new AbortController();
  await guard.run(
    scope.operation,
    { storyId: 'missing' },
    controller.signal,
    () => {
      controller.abort();
      return invalid();
    },
    scope,
  );
  await missing();
  await missing();
  expect(invalid).toHaveBeenCalledTimes(7);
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
