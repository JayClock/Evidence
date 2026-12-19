import { describe, it, expect } from 'vitest';
import {
  VERSION,
  MAX_FRAME_BYTES,
  parseRequest,
  parseResponse,
  event,
  methods,
  parameters,
} from './index.js';
const request = {
  jsonrpc: '2.0',
  id: 0,
  method: 'initialize',
  params: { version: VERSION, buildId: 'demo' },
};
const response = {
  jsonrpc: '2.0',
  id: 0,
  result: {
    version: VERSION,
    buildId: 'demo',
    capabilities: ['shutdown'],
    maxFrameBytes: MAX_FRAME_BYTES,
  },
};
const roundTrip = (input: unknown) => JSON.parse(JSON.stringify(input));
describe('app server protocol', () => {
  it('negotiates a subset of capabilities and rejects a different build', () => {
    const r = parseRequest(roundTrip(request));
    expect(parseResponse(roundTrip(response), r)).toEqual(response);
    expect(() =>
      parseResponse(
        { ...response, result: { ...response.result, buildId: 'other' } },
        r,
      ),
    ).toThrow();
    expect(() => parseResponse({ ...response, id: 1 }, r)).toThrow();
  });
  it.each([
    { method: 'shell.exec' },
    { params: { version: { major: 2, minor: 0 } } },
    {
      method: 'model.apply',
      params: { sessionId: 'a', operator: 'test', input: {} },
    },
    { method: 'workspace.snapshot', params: { sessionId: 'a', root: 'other' } },
    { params: { ...request.params, apiKey: 'redacted' } },
  ])('rejects invalid input %#', (changes) => {
    expect(() => parseRequest({ ...request, ...changes })).toThrow();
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
    expect(parseResponse(roundTrip(failure), parseRequest(request))).toEqual(
      failure,
    );
  });
});
it('rejects a receipt from another operation or session', () => {
  const r = parseRequest({
    ...request,
    method: 'model.undo',
    params: { sessionId: 's', operationId: 'a', expectedRevision: 2 },
  });
  const result = { sessionId: 's', operationId: 'a', revision: 3 };
  expect(parseResponse({ ...response, result }, r)).toEqual({
    ...response,
    result,
  });
  for (const changes of [
    { sessionId: 'other' },
    { operationId: 'other' },
    { revision: -1 },
  ])
    expect(() =>
      parseResponse({ ...response, result: { ...result, ...changes } }, r),
    ).toThrow();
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
