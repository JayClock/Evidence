import { createHash, randomUUID } from 'node:crypto';
import type { Readable, Writable } from 'node:stream';
import {
  CancellationTokenSource,
  createMessageConnection,
  ErrorCodes,
  Message,
  ResponseError,
  type MessageConnection,
} from 'vscode-jsonrpc/node';
import {
  CHUNK_BYTES,
  HANDSHAKE_TIMEOUT_MS,
  MAX_CHUNKS,
  MAX_FRAME_BYTES,
  chunk,
  errorData,
  event,
  parseRequest,
  parseResult,
  requestId,
  transfer,
  type Method,
  type Request,
  type RpcResult,
} from '@evidence/protocol';
import type { z } from 'zod';
import { BoundedReader, BoundedWriter } from './rpcTransport.js';

export { BoundedReader, BoundedWriter, readFrames } from './rpcTransport.js';
export {
  createMessageConnection,
  ErrorCodes,
  Message,
  ResponseError,
  type CancellationToken,
} from 'vscode-jsonrpc/node';

export type RuntimeEvent = z.infer<typeof event>['params'];
type Transfer = z.infer<typeof transfer>;
const RESULT_UNKNOWN = 'CLI_DISCONNECTED_RESULT_UNKNOWN';

export function isControlMethod(method: string) {
  return (
    method === 'task.cancel' ||
    method === 'agent.cancel' ||
    method === 'workspace.close' ||
    method === 'workspace.detach' ||
    method === 'debug.stop'
  );
}

export function rpcError(
  code: number,
  message: string,
  currentRevision?: number,
) {
  return new ResponseError(code, message, {
    code: message,
    retryable: message === 'WORKSPACE_BUSY' || message === 'SERVER_BUSY',
    correlationId: randomUUID(),
    currentRevision,
  });
}

function transferIdentity(request: Request, result: RpcResult) {
  if (
    typeof result.sessionId === 'string' &&
    typeof result.revision === 'number'
  )
    return { sessionId: result.sessionId, revision: result.revision };
  if (request.method === 'events.resume' && Array.isArray(result.events)) {
    const last = result.events.at(-1);
    if (last)
      return {
        sessionId: request.params.sessionId,
        revision: event.parse(last).params.revision,
      };
  }
  return undefined;
}

export function sendTransfers(
  connection: Pick<MessageConnection, 'sendNotification'>,
  writer: BoundedWriter,
) {
  return async (
    id: string | undefined,
    request: Request,
    result: RpcResult,
    signal: AbortSignal,
    onSettled: (release: () => void) => void,
  ) => {
    // Leave room for the library's response envelope and request ID.
    const json = JSON.stringify(result);
    const size = Buffer.byteLength(json);
    if (size <= MAX_FRAME_BYTES - 4096) return result;
    const identity = transferIdentity(request, result);
    const count = Math.ceil(size / CHUNK_BYTES);
    if (!id || !identity || count > MAX_CHUNKS)
      throw rpcError(-32600, 'FRAME_TOO_LARGE');
    const release = writer.reserve(count, count * CHUNK_BYTES);
    if (!release) throw rpcError(-32003, 'SERVER_BUSY');
    let transferred = false;
    // Charge the retained chunks at their decoded size. The writer encodes one
    // frame at a time, and the receipt uses the same reservation as the chunks.
    try {
      const bytes = Buffer.from(json);
      const metadata = {
        ...identity,
        transferId: id,
        count,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      };
      for (let index = 0; index < count; index++) {
        if (signal.aborted) throw rpcError(-32800, 'REQUEST_CANCELLED');
        const content = bytes
          .subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES)
          .toString('base64');
        await connection.sendNotification(
          'chunk',
          writer.transferFrame({ ...metadata, index, content }),
        );
      }
      if (signal.aborted) throw rpcError(-32800, 'REQUEST_CANCELLED');
      onSettled(release);
      transferred = true;
      return writer.transferFrame({ transfer: metadata });
    } finally {
      if (!transferred) release();
    }
  };
}

type ReceiveTransfer = {
  request: Request;
  parts: Buffer[];
  metadata?: Transfer;
  cancelled: boolean;
};

export function createRuntimeRpcClient(
  input: Readable,
  output: Writable,
  options: {
    onEvent?: (event: RuntimeEvent) => void;
    onDisconnect?: (error: Error) => void;
    handshakeMs?: number;
    requestMs?: number;
  } = {},
) {
  const pending = new Map<string, ReceiveTransfer>();
  const writer = new BoundedWriter(output);
  let retainedChunks = 0;
  let calls = 0;
  let disconnectError: Error | undefined;
  const reader = new BoundedReader(input, (frame) => {
    if ('error' in frame) throw Error(frame.error);
    const value = frame.value as Message | undefined;
    if (value?.jsonrpc !== '2.0') throw Error('INVALID_RESPONSE');
    if (!('method' in value) && Message.isResponse(value)) {
      if (value.error !== undefined) {
        if (
          value.result !== undefined ||
          !Number.isInteger(value.error?.code) ||
          typeof value.error.message !== 'string'
        )
          throw Error('INVALID_RESPONSE');
        const error = errorData.parse(value.error.data);
        if (value.id === null) throw Error(error.code);
      }
      if (requestId.safeParse(value.id).success) return value;
    }
    if (
      Message.isNotification(value) &&
      !('result' in value || 'error' in value) &&
      (value.method === 'event' || value.method === 'chunk')
    )
      return value;
    throw Error('INVALID_RESPONSE');
  });
  const connection = createMessageConnection(reader, writer);
  function disconnect(error = Error(RESULT_UNKNOWN)) {
    if (disconnectError) return;
    disconnectError = error;
    for (const item of pending.values()) release(item);
    pending.clear();
    writer.abort(error);
    reader.stop();
    connection.dispose();
    options.onDisconnect?.(error);
  }
  function release(item: ReceiveTransfer) {
    retainedChunks -= item.parts.length;
    item.parts.length = 0;
    delete item.metadata;
  }
  connection.onError(([error]) => disconnect(error));
  connection.onNotification('event', (params: unknown) => {
    try {
      options.onEvent?.(
        event.parse({ jsonrpc: '2.0', method: 'event', params }).params,
      );
    } catch {
      disconnect(Error('INVALID_EVENT'));
    }
  });
  connection.onNotification('chunk', (params: unknown) => {
    try {
      const { index, content, ...metadata } = chunk.parse(params);
      const item = pending.get(metadata.transferId);
      if (!item) throw Error('INVALID_CHUNK');
      const { request } = item;
      if (
        !('sessionId' in request.params) ||
        request.params.sessionId !== metadata.sessionId ||
        ('revision' in request.params &&
          request.params.revision !== metadata.revision)
      )
        throw Error('INVALID_CHUNK');
      if (item.cancelled) return;
      if (
        index !== item.parts.length ||
        retainedChunks >= MAX_CHUNKS ||
        (item.metadata &&
          (item.metadata.count !== metadata.count ||
            item.metadata.sha256 !== metadata.sha256 ||
            item.metadata.revision !== metadata.revision))
      )
        throw Error('INVALID_CHUNK');
      const part = Buffer.from(content, 'base64');
      if (
        part.length > CHUNK_BYTES ||
        (index < metadata.count - 1 && part.length !== CHUNK_BYTES)
      )
        throw Error('INVALID_CHUNK');
      item.metadata ??= metadata;
      item.parts.push(part);
      retainedChunks++;
    } catch {
      disconnect(Error('INVALID_CHUNK'));
    }
  });
  connection.listen();
  void reader.finished.then(() => disconnect(), disconnect);

  async function call(
    method: Method,
    params: unknown = {},
    signal?: AbortSignal,
  ) {
    if (disconnectError) throw Error('CLI_DISCONNECTED');
    if (
      calls >= (method === 'shutdown' ? 65 : isControlMethod(method) ? 64 : 56)
    )
      throw Error('CLI_BUSY');
    signal?.throwIfAborted();
    const request = parseRequest(method, JSON.parse(JSON.stringify(params)));
    const id = 'sessionId' in request.params ? randomUUID() : undefined;
    const item: ReceiveTransfer | undefined = id
      ? { request, parts: [], cancelled: false }
      : undefined;
    if (id && item) pending.set(id, item);
    const source = new CancellationTokenSource();
    const cancel = () => {
      if (item && !disconnectError) {
        item.cancelled = true;
        release(item);
      }
      source.cancel();
    };
    signal?.addEventListener('abort', cancel, { once: true });
    const timeout = setTimeout(
      () => {
        if (method === 'initialize') disconnect(Error('HANDSHAKE_TIMEOUT'));
        else {
          cancel();
          void writer.drain().then(() => disconnect());
        }
      },
      method === 'initialize'
        ? (options.handshakeMs ?? HANDSHAKE_TIMEOUT_MS)
        : (options.requestMs ?? 120000),
    );
    calls++;
    try {
      let result: RpcResult;
      try {
        result = await connection.sendRequest<RpcResult>(
          method,
          id ? { ...request.params, transferId: id } : request.params,
          source.token,
        );
      } catch (error) {
        if (disconnectError)
          throw method === 'initialize'
            ? disconnectError
            : Error(RESULT_UNKNOWN);
        if (error instanceof ResponseError) {
          if (
            error.code === ErrorCodes.MessageWriteError &&
            error.message === 'FRAME_TOO_LARGE'
          )
            throw Error(error.message);
          const data = errorData.safeParse(error.data);
          if (data.success)
            throw Object.assign(Error(error.message), data.data);
        }
        disconnect(Error('INVALID_RESPONSE'));
        throw Error(RESULT_UNKNOWN);
      }
      if (result && typeof result === 'object' && 'transfer' in result) {
        if (item?.cancelled) throw Error(RESULT_UNKNOWN);
        try {
          const last = transfer.parse(result.transfer);
          if (
            !item?.metadata ||
            Object.keys(result).length !== 1 ||
            last.transferId !== id ||
            last.count !== item.parts.length ||
            last.count !== item.metadata.count ||
            last.sha256 !== item.metadata.sha256 ||
            last.sessionId !== item.metadata.sessionId ||
            last.revision !== item.metadata.revision
          )
            throw Error('CHUNK_MISMATCH');
          const hash = createHash('sha256');
          for (const part of item.parts) hash.update(part);
          if (hash.digest('hex') !== last.sha256) throw Error('CHUNK_CORRUPT');
          const decoder = new TextDecoder('utf-8', { fatal: true });
          const text = item.parts.map((part) =>
            decoder.decode(part, { stream: true }),
          );
          text.push(decoder.decode());
          result = parseResult(JSON.parse(text.join('')), request);
          const identity = transferIdentity(request, result);
          if (
            identity?.sessionId !== last.sessionId ||
            identity.revision !== last.revision
          )
            throw Error('CHUNK_MISMATCH');
          return result;
        } catch (error) {
          disconnect(error instanceof Error ? error : Error('INVALID_CHUNK'));
          throw Error(RESULT_UNKNOWN);
        }
      }
      try {
        if (item?.parts.length) throw Error('CHUNK_MISMATCH');
        return parseResult(result, request);
      } catch (error) {
        disconnect(error instanceof Error ? error : Error('INVALID_RESPONSE'));
        throw method === 'initialize' ? error : Error(RESULT_UNKNOWN);
      }
    } finally {
      calls--;
      clearTimeout(timeout);
      signal?.removeEventListener('abort', cancel);
      source.dispose();
      if (id && item && pending.delete(id)) release(item);
    }
  }

  return { call, disconnect };
}
