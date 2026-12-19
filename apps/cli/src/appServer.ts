import {
  createRuntimeHost,
  capabilities,
  EditorError,
} from '@evidence/runtime';
import { agentPorts } from './commands/agent.js';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Readable, Writable } from 'node:stream';
import {
  failure,
  chunk,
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
function errorReply(
  id: string | number | null,
  code: number,
  message: string,
  currentRevision?: number,
) {
  return failure.parse({
    jsonrpc: '2.0',
    id,
    error: {
      code,
      message,
      data: {
        code: message,
        retryable: message === 'WORKSPACE_BUSY',
        currentRevision,
        correlationId: randomUUID(),
      },
    },
  });
}
export async function serve(
  buildId: string,
  input: Readable = process.stdin,
  output: Writable = process.stdout,
  templates?: string,
) {
  let initialized = false;
  let pending = Promise.resolve();
  let queued = 0;
  function send(value: unknown) {
    const frame = JSON.stringify(value);
    if (Buffer.byteLength(frame) > MAX_FRAME_BYTES)
      throw Error('FRAME_TOO_LARGE');
    if (queued >= 128) throw Error('OUTPUT_LIMIT');
    queued++;
    pending = pending
      .then(async () => {
        if (!output.write(frame + '\n')) await once(output, 'drain');
      })
      .finally(() => {
        queued--;
      });
    return pending;
  }
  // Electron uses a separate inherited IPC pipe for launch material. No launch
  // parameters or credentials are accepted by the public JSON-RPC transport.
  const automated = process.env.EVIDENCE_DESKTOP_HOST === '1' && !!process.send;
  const agent = agentPorts();
  function privateRequest<T>(fields: Record<string, unknown>, code: string) {
    return new Promise<T>((resolve, reject) => {
      const id = randomUUID();
      const cleanup = () => {
        clearTimeout(timer);
        process.off('message', receive);
        process.off('disconnect', failed);
      };
      const failed = () => {
        cleanup();
        reject(Error(code));
      };
      function receive(value: unknown) {
        const response = value as {
          id: string;
          selection?: T;
        };
        if (response?.id !== id) return;
        cleanup();
        if (response.selection !== undefined) resolve(response.selection);
        else failed();
      }
      const timer = setTimeout(failed, 30000);
      process.on('message', receive);
      process.once('disconnect', failed);
      process.send?.({ id, ...fields }, (error: Error | null) => {
        if (error) failed();
      });
    });
  }
  if (automated)
    agent.resolveLaunchSpec = (directory) =>
      privateRequest({ directory }, 'AI_NOT_CONFIGURED');
  const host = createRuntimeHost(
    (message) => {
      try {
        void send(message).catch(() => input.destroy());
      } catch {
        input.destroy();
      }
    },
    {
      automated,
      resolveProfiles: automated
        ? (origins, roles) =>
            privateRequest<string>({ origins, roles }, 'HTTP_AUTH_UNAVAILABLE')
        : undefined,
      agent,
      drafts: process.env.EVIDENCE_DRAFTS_DIR,
      templates: templates ?? process.env.EVIDENCE_STARTERS_DIR,
    },
  );
  try {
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
            value.id.trim() === value.id &&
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
      const success = async (result: unknown) => {
        const response = parseResponse(
          { jsonrpc: '2.0', id, result: JSON.parse(JSON.stringify(result)) },
          request,
        );
        const bytes = Buffer.from(JSON.stringify(response));
        if (bytes.length <= MAX_FRAME_BYTES) return send(response);
        if (!('result' in response)) throw Error('FRAME_TOO_LARGE');
        const { sessionId, revision } = response.result;
        const size = 1024 * 1024;
        const count = Math.ceil(bytes.length / size);
        const sha256 = createHash('sha256').update(bytes).digest('hex');
        for (let index = 0; index < count; index++)
          await send({
            jsonrpc: '2.0',
            method: 'chunk',
            params: {
              id,
              ...chunk.parse({
                sessionId,
                revision,
                index,
                count,
                sha256,
                content: bytes
                  .subarray(index * size, (index + 1) * size)
                  .toString('base64'),
              }),
            },
          });
      };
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
          capabilities,
          maxFrameBytes: MAX_FRAME_BYTES,
        });
        initialized = true;
        continue;
      }
      if (!initialized) {
        await send(errorReply(id, -32002, 'NOT_INITIALIZED'));
        continue;
      }
      try {
        if (request.method === 'shutdown') {
          await host.shutdown();
          await success({});
          return 0;
        }
        if (!capabilities.includes(request.method)) {
          await send(errorReply(id, -32601, 'METHOD_NOT_FOUND'));
          continue;
        }
        await success(await host.handle(request));
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        const code =
          error instanceof EditorError
            ? error.code
            : /^[A-Z][A-Z_]+$/.test(message)
              ? message
              : message.startsWith('WORKSPACE_BUSY:')
                ? 'WORKSPACE_BUSY'
                : 'OPERATION_FAILED';
        await send(
          errorReply(
            id,
            -32001,
            code,
            error instanceof EditorError ? error.currentRevision : undefined,
          ),
        );
      }
    }
    await host.shutdown();
    return 0;
  } finally {
    await host.shutdown(true);
    await pending;
  }
}
