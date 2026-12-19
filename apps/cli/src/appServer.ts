import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Readable, Writable } from 'node:stream';
import {
  failure,
  methods,
  parseRequest,
  parseResponse,
  VERSION,
  MAX_FRAME_BYTES,
  type Request,
} from '@evidence/protocol';

// Read raw bytes so split UTF-8 sequences survive and a missing newline cannot
// allocate an unbounded string. Discard the entire oversized frame, then resume.
async function* frames(input: Readable) {
  const buffer = Buffer.allocUnsafe(MAX_FRAME_BYTES);
  let length = 0;
  for await (const chunk of input) {
    const data = Buffer.from(chunk);
    for (let offset = 0; offset < data.length; ) {
      const delimiter = data.indexOf(10, offset);
      const end = delimiter < 0 ? data.length : delimiter;
      const size = end - offset;
      if (length + size <= MAX_FRAME_BYTES)
        data.copy(buffer, length, offset, end);
      length += size;
      if (delimiter >= 0) {
        yield length > MAX_FRAME_BYTES ? null : buffer.subarray(0, length);
        length = 0;
      }
      offset = end + 1;
    }
  }
  if (length)
    yield length > MAX_FRAME_BYTES ? null : buffer.subarray(0, length);
}
function errorReply(id: string | number | null, code: number, message: string) {
  return failure.parse({
    jsonrpc: '2.0',
    id,
    error: {
      code,
      message,
      data: { code: message, retryable: false, correlationId: randomUUID() },
    },
  });
}
export async function serve(
  buildId: string,
  input: Readable = process.stdin,
  output: Writable = process.stdout,
) {
  let initialized = false;
  async function send(value: unknown) {
    const frame = JSON.stringify(value);
    if (Buffer.byteLength(frame) > MAX_FRAME_BYTES)
      throw Error('FRAME_TOO_LARGE');
    if (!output.write(frame + '\n')) await once(output, 'drain');
  }
  for await (const bytes of frames(input)) {
    if (!bytes) {
      await send(errorReply(null, -32600, 'FRAME_TOO_LARGE'));
      continue;
    }
    let value: unknown;
    try {
      value = JSON.parse(
        new TextDecoder('utf8', { fatal: true }).decode(bytes),
      );
    } catch {
      await send(errorReply(null, -32700, 'PARSE_ERROR'));
      continue;
    }
    if (
      !value ||
      typeof value !== 'object' ||
      !('jsonrpc' in value) ||
      value.jsonrpc !== '2.0' ||
      !('id' in value) ||
      !('method' in value) ||
      typeof value.method !== 'string' ||
      !(
        (typeof value.id === 'string' &&
          value.id.trim() &&
          value.id.length <= 512) ||
        (typeof value.id === 'number' &&
          Number.isSafeInteger(value.id) &&
          value.id >= 0)
      )
    ) {
      await send(errorReply(null, -32600, 'INVALID_REQUEST'));
      continue;
    }
    const id = value.id;
    if (!methods.some((name) => name === value.method)) {
      await send(errorReply(id, -32601, 'METHOD_NOT_FOUND'));
      continue;
    }
    let request: Request;
    try {
      request = parseRequest(value);
    } catch {
      await send(errorReply(id, -32602, 'INVALID_PARAMS'));
      continue;
    }
    const success = (result: unknown) =>
      send(parseResponse({ jsonrpc: '2.0', id, result }, request));
    if (request.method === 'initialize') {
      if (initialized) {
        await send(errorReply(id, -32600, 'ALREADY_INITIALIZED'));
        continue;
      }
      if (request.params.buildId && request.params.buildId !== buildId) {
        await send(errorReply(id, -32000, 'BUILD_MISMATCH'));
        continue;
      }
      await success({
        version: VERSION,
        buildId,
        capabilities: ['shutdown'],
        maxFrameBytes: MAX_FRAME_BYTES,
      });
      initialized = true;
      continue;
    }
    if (!initialized) {
      await send(errorReply(id, -32002, 'NOT_INITIALIZED'));
      continue;
    }
    if (request.method === 'shutdown') {
      await success({});
      return 0;
    }
    await send(errorReply(id, -32601, 'METHOD_NOT_FOUND'));
  }
  return 0;
}
