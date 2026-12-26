import { describe, it, expect } from 'vitest';
import {
  VERSION,
  MAX_FRAME_BYTES,
  parseRequest,
  parseResult,
  errorData,
  event,
  methods,
  parameters,
} from './index.js';
const request = {
  jsonrpc: '2.0',
  id: 0,
  method: 'initialize',
  params: { version: { major: 4, minor: 0 }, buildId: 'demo' },
};
const response = {
  jsonrpc: '2.0',
  id: 0,
  result: {
    version: { major: 4, minor: 0 },
    buildId: 'demo',
    capabilities: ['shutdown'],
    maxFrameBytes: MAX_FRAME_BYTES,
  },
};
const roundTrip = (input: unknown) => JSON.parse(JSON.stringify(input));
describe('app server protocol', () => {
  it('negotiates a subset of capabilities and rejects a different build', () => {
    expect(VERSION).toEqual(request.params.version);
    const r = parseRequest(request.method, roundTrip(request.params));
    expect(parseResult(roundTrip(response.result), r)).toEqual(response.result);
    expect(() =>
      parseResult({ ...response.result, buildId: 'other' }, r),
    ).toThrow('BUILD_MISMATCH');
    expect(() =>
      parseResult({ ...response.result, version: { major: 3, minor: 0 } }, r),
    ).toThrow('PROTOCOL_VERSION_MISMATCH');
  });
  it.each([
    { method: 'shell.exec' },
    { params: { version: { major: -1, minor: 0 } } },
    {
      method: 'model.apply',
      params: { sessionId: 'a', operator: 'test', input: {} },
    },
    { method: 'workspace.snapshot', params: { sessionId: 'a', root: 'other' } },
    { params: { ...request.params, apiKey: 'redacted' } },
  ])('rejects invalid input %#', (changes) => {
    const input = { ...request, ...changes };
    expect(() => parseRequest(input.method, input.params)).toThrow();
  });
  it('validates workspace development targets at the configuration boundary', () => {
    const configure = (development: unknown) =>
      parameters['workspace.configure'].parse({
        sessionId: 'session',
        expectedRevision: 1,
        operationId: 'settings',
        configRevision: 'config',
        config: { delivery: { development } },
      });
    const targets = { types: ['typescript'], mock: ['msw'] };
    expect(configure(targets).config.delivery.development).toEqual(targets);
    expect(() => configure({ mock: ['http', 'http'] })).toThrow();
    expect(() => configure({ types: ['msw'] })).toThrow();
  });
  it('requires method-specific parameters', () => {
    for (const name of methods)
      if (name !== 'shutdown')
        expect(parameters[name].safeParse({}).success, name).toBe(false);
  });
  it('round trips sequenced events and structured failures', () => {
    const e = {
      jsonrpc: '2.0',
      method: 'event',
      params: {
        sessionId: 's',
        seq: 2,
        revision: 1,
        type: 'applied',
        data: { name: '采购' },
      },
    };
    expect(event.parse(roundTrip(e))).toEqual(e);
    const failure = {
      jsonrpc: '2.0',
      id: 0,
      error: {
        code: -32001,
        message: 'Stale revision',
        data: {
          code: 'REVISION_CONFLICT',
          retryable: false,
          correlationId: 'r',
          currentRevision: 3,
        },
      },
    };
    expect(errorData.parse(roundTrip(failure.error.data))).toEqual(
      failure.error.data,
    );
  });
});
it.each([
  ['delivery.preview', { sessionId: 'session', revision: 7 }],
  ['story.read', { sessionId: 'session', revision: 7, flowId: 'journey' }],
  [
    'story.step',
    {
      sessionId: 'session',
      revision: 7,
      flowId: 'journey',
      stepRef: 'story#step',
    },
  ],
  [
    'story.compare',
    {
      sessionId: 'session',
      revision: 7,
      flowId: 'journey',
      variantId: 'variation',
      checkpointId: 'checkpoint',
    },
  ],
  ['sensors.latest', { sessionId: 'session' }],
  ['sensors.run', { sessionId: 'session', revision: 7, scope: ['api'] }],
  ['workspace.status', { sessionId: 'session' }],
  ['events.resume', { sessionId: 'session', after: 3 }],
] as const)(
  'freezes the cross-process request identity for %s',
  (method, params) => {
    expect(parseRequest(method, roundTrip(params))).toEqual({ method, params });
    for (const extra of [
      { rootPath: '/private/workspace' },
      { document: {} },
      { transferId: 'wire-only' },
    ])
      expect(() => parseRequest(method, { ...params, ...extra })).toThrow();
  },
);

it('requires an explicit story ID when reading an existing revision', () => {
  const params = { sessionId: 'session', revision: 7 };
  expect(() => parseRequest('story.read', params)).toThrow();
  expect(() =>
    parseRequest('story.read', { ...params, flowId: ' ' }),
  ).toThrow();
});

it('rejects a receipt from another operation or session', () => {
  const r = parseRequest('model.undo', {
    sessionId: 's',
    operationId: 'a',
    expectedRevision: 2,
  });
  const result = { sessionId: 's', operationId: 'a', revision: 3 };
  expect(parseResult(result, r)).toEqual(result);
  for (const changes of [
    { sessionId: 'other' },
    { operationId: 'other' },
    { revision: -1 },
  ])
    expect(() => parseResult({ ...result, ...changes }, r)).toThrow();
});

it('admits local HTTP targets but refuses embedded credentials and query strings', () => {
  const debug = (baseUrl: string) =>
    parameters['debug.start'].safeParse({
      sessionId: 'w',
      revision: 1,
      chainId: '12345678-1234-4123-8123-123456789abc',
      flowId: 'sign',
      target: { mode: 'backend', baseUrl },
    }).success;
  for (const origin of [
    'http://127.0.0.1:4012',
    'https://[::1]/service',
    'http://localhost',
    'https://orders',
  ])
    expect(debug(origin)).toBe(true);
  for (const origin of [
    'https://user@host',
    'file:///tmp',
    'http://localhost?token=fake',
    'http://localhost#secret',
    'http://',
  ])
    expect(debug(origin)).toBe(false);
});

it('checks acceptance input identity and preparation failures on both event boundaries', () => {
  const d = 'a'.repeat(64);
  const current = {
    sourceDigest: 'sha256:' + d,
    configDigest: d,
    suiteDigest: d,
    contractMode: 'manifest',
  };
  const input = {
    version: 1,
    current,
    executedSide: 'current',
    selectionDigest: d,
  };
  const wire = (type: string, data: unknown) =>
    roundTrip({
      jsonrpc: '2.0',
      method: 'event',
      params: { sessionId: 's', seq: 1, revision: 1, taskId: 't', type, data },
    });
  for (const data of [
    { suites: [] },
    { suites: [], input },
    {
      suites: [],
      input: {
        ...input,
        baseline: { ...current, contractMode: 'published', contractDigest: d },
        executedSide: 'baseline',
      },
    },
  ]) {
    const e = wire('completed', data);
    expect(event.parse(e)).toEqual(e);
  }
  for (const fields of [
    { selectionDigest: 'invalid' },
    { current: { ...current, sourceDigest: d } },
    { executedSide: 'baseline' },
    { current: { ...current, contractMode: 'published' } },
    { current: { ...current, credentials: 'fixture' } },
  ]) {
    expect(
      event.safeParse(
        wire('completed', { suites: [], input: { ...input, ...fields } }),
      ).success,
    ).toBe(false);
  }
  for (const code of ['ACCEPTANCE_INPUT_STALE', 'ACCEPTANCE_INPUT_MISSING']) {
    const failed = wire('failed', { code });
    expect(event.parse(failed)).toEqual(failed);
    delete failed.params.taskId;
    expect(event.safeParse(failed).success).toBe(false);
  }
  expect(
    event.safeParse(wire('failed', { code: 'ACCEPTANCE_INPUT_UNKNOWN' }))
      .success,
  ).toBe(false);
});

it('binds a validated review proposal to the completed task and revision', () => {
  const proposal = {
    rootPath: '/project',
    requestId: 'discussion',
    revision: 1,
    original: '记录意见',
    target: { kind: 'step', storyId: 'order', stepId: 'sign' },
    suggestion: { kind: 'note' },
    sources: [],
  };
  const accepts = (reviewProposal: unknown, type = 'completed') =>
    event.safeParse({
      jsonrpc: '2.0',
      method: 'event',
      params: {
        sessionId: 'project',
        seq: 1,
        revision: 1,
        taskId: 'discussion',
        type,
        data: { reviewProposal },
      },
    }).success;
  expect(accepts(proposal)).toBe(true);
  expect(accepts(proposal, 'progress')).toBe(false);
  expect(accepts({ ...proposal, revision: 0 })).toBe(false);
  expect(accepts({ ...proposal, requestId: 'previous' })).toBe(false);
  expect(accepts({ ...proposal, suggestion: {} })).toBe(false);
});

it('accepts questions only on one verified completion of the same task and revision', () => {
  const origin = { storyId: 'order', stepId: 'pay', sequence: 2 };
  const storyAnswerSource = {
    flowId: 'order',
    revision: 1,
    origin,
    source: origin,
  };
  const reviewProposal = {
    rootPath: '/test',
    requestId: 'turn',
    revision: 1,
    target: { kind: 'step', storyId: 'order', stepId: 'pay' },
    original: '36',
    suggestion: {
      kind: 'clarify',
      known: [],
      unresolved: ['单位'],
      question: '单位是什么？',
    },
    sources: [],
  };
  const item = { topic: 'source', question: '付款依据是什么？' };
  const followUps = { requestId: 'turn', revision: 1, items: [item] };
  const accepts = (data: unknown, type = 'completed') =>
    event.safeParse({
      jsonrpc: '2.0',
      method: 'event',
      params: {
        sessionId: 's',
        taskId: 'turn',
        revision: 1,
        seq: 1,
        type,
        data,
      },
    }).success;
  expect(accepts({ storyAnswerSource, followUps })).toBe(true);
  expect(accepts({ reviewProposal, followUps })).toBe(true);
  expect(accepts({ storyAnswerSource })).toBe(true);
  for (const type of ['progress', 'failed', 'cancelled', 'approval'])
    expect(accepts({ storyAnswerSource, followUps }, type)).toBe(false);
  for (const invalid of [
    { followUps },
    { reviewProposal, storyAnswerSource, followUps },
    { storyAnswerSource, followUps, checkpointId: 'write' },
    {
      reviewProposal: { ...reviewProposal, suggestion: { kind: 'note' } },
      followUps,
    },
  ])
    expect(accepts(invalid)).toBe(false);
  for (const patch of [
    { requestId: 'other' },
    { revision: 0 },
    { items: [] },
    { items: Array(4).fill(item) },
    { items: [{ ...item, command: 'approve' }] },
    { items: [{ ...item, topic: 'approve' }] },
    ...[
      'a\nb',
      'https://example.org',
      '<button>',
      '**bold**',
      '甲'.repeat(65),
    ].map((question) => ({ items: [{ ...item, question }] })),
  ])
    expect(
      accepts({ storyAnswerSource, followUps: { ...followUps, ...patch } }),
    ).toBe(false);
  expect(
    accepts({
      storyAnswerSource,
      followUps: {
        ...followUps,
        items: [{ ...item, question: '𠮷'.repeat(64) }],
      },
    }),
  ).toBe(true);
});
