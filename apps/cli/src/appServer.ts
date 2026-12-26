import {
  createRuntimeHost,
  capabilities,
  EditorError,
} from '@evidence/runtime';
import { agentPorts } from './commands/agent.js';
import type { BuiltinPiLaunchConfig } from '@evidence/agent';
import { randomUUID } from 'node:crypto';
import type { Readable, Writable } from 'node:stream';
import {
  HANDSHAKE_TIMEOUT_MS,
  MAX_FRAME_BYTES,
  VERSION,
  isCurrentVersion,
  methods,
  parseRequest,
  parseResult,
  requestId,
  transferId,
  type Request,
} from '@evidence/protocol';
import {
  BoundedReader,
  BoundedWriter,
  createMessageConnection,
  isControlMethod,
  Message,
  rpcError,
  sendTransfers,
  ResponseError,
  type CancellationToken,
} from '@evidence/runtime/rpc';

export async function serve(
  buildId: string,
  input: Readable = process.stdin,
  output: Writable = process.stdout,
  templates?: string,
  handshakeMs = HANDSHAKE_TIMEOUT_MS,
) {
  let initialized = false;
  let closing = false;
  let stopped = false;
  let failed = false;
  let retained = 0;
  let calls = 0;
  const lifetime = new AbortController();
  const automated = process.env.EVIDENCE_DESKTOP_HOST === '1' && !!process.send;
  // Desktop publication can occupy the event loop while a large response is
  // draining. Keep the shorter stalled-reader deadline for public stdio.
  const writer = new BoundedWriter(output, automated ? 30_000 : undefined);
  const active = new Set<Promise<void>>();
  // Only admission checks use wire IDs. MessageConnection owns correlation.
  const ids = new Map<string, string | number>();
  const transfers = new Set<string>();
  const admission = new WeakMap<
    object,
    { size: number; settle?: () => void; releaseTransfer?: () => void }
  >();
  const rejectFrame = async (
    id: string | number | null,
    code: number,
    message: string,
  ) => {
    await writer.write({
      jsonrpc: '2.0',
      id,
      error: rpcError(code, message).toJson(),
    });
  };
  const reader = new BoundedReader(input, async (frame) => {
    if ('error' in frame) {
      await rejectFrame(null, -32700, frame.error);
      return undefined;
    }
    const value = frame.value as Message | undefined;
    if (
      value?.jsonrpc === '2.0' &&
      Message.isRequest(value) &&
      value.id !== null &&
      !('result' in value || 'error' in value) &&
      requestId.safeParse(value.id).success
    ) {
      const key = String(value.id);
      if (ids.has(key)) {
        await rejectFrame(null, -32600, 'REQUEST_ID_REUSED');
        return undefined;
      }
      if (
        !value.params ||
        typeof value.params !== 'object' ||
        Array.isArray(value.params)
      ) {
        await rejectFrame(value.id, -32602, 'INVALID_PARAMS');
        return undefined;
      }
      admission.set(value.params, { size: frame.bytes });
      ids.set(key, value.id);
      return value;
    }
    if (
      value?.jsonrpc === '2.0' &&
      Message.isNotification(value) &&
      value.method === '$/cancelRequest' &&
      !('result' in value || 'error' in value)
    ) {
      const parsed = requestId.safeParse(
        (value.params as { id?: unknown } | undefined)?.id,
      );
      if (parsed.success && ids.get(String(parsed.data)) === parsed.data)
        return value;
      return undefined;
    }
    await rejectFrame(null, -32600, 'INVALID_REQUEST');
    return undefined;
  });
  function lost(error = Error('OUTPUT_CLOSED')) {
    failed = true;
    lifetime.abort(error);
    reader.stop();
    writer.abort(error);
  }
  const connection = createMessageConnection(reader, writer, undefined, {
    messageStrategy: {
      handleMessage(message, dispatch) {
        const work = Promise.resolve(dispatch(message)).finally(() => {
          active.delete(work);
          if (Message.isRequest(message)) {
            const slot = admission.get(message.params as object);
            slot?.releaseTransfer?.();
            slot?.settle?.();
            ids.delete(String(message.id));
            if (message.method === 'shutdown' && stopped) reader.stop();
          }
        });
        active.add(work);
        return work;
      },
    },
  });
  connection.onError(([error]) => lost(error));
  connection.onClose(() => lost());
  const sendResult = sendTransfers(connection, writer);
  const disconnect = () => lost();
  // Electron uses a separate inherited IPC pipe for launch material. No launch
  // parameters or credentials are accepted by the public JSON-RPC transport.
  let supported = capabilities;
  const agent = agentPorts();
  function privateRequest<T>(fields: Record<string, unknown>, code: string) {
    return new Promise<T>((resolve, reject) => {
      const id = randomUUID();
      const cleanup = () => {
        clearTimeout(timer);
        process.off('message', receive);
        process.off('disconnect', failed);
        lifetime.signal.removeEventListener('abort', failed);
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
        else reject(Error(code));
      }
      lifetime.signal.throwIfAborted();
      const timer = setTimeout(failed, 30000);
      process.on('message', receive);
      process.once('disconnect', failed);
      lifetime.signal.addEventListener('abort', failed, { once: true });
      process.send?.({ id, ...fields }, (error: Error | null) => {
        if (error) failed();
      });
    });
  }
  if (automated)
    agent.resolveLaunchSpec = async (directory) => {
      const config = await privateRequest<BuiltinPiLaunchConfig>(
        { directory },
        'AI_NOT_CONFIGURED',
      );
      if (config.subscription) {
        config.resolveSubscription = () =>
          privateRequest(
            { subscriptionProvider: config.providerId },
            '订阅授权不可用，请在 AI 模型服务中重新登录。',
          );
      }
      return config;
    };
  const host = createRuntimeHost(
    (message) => {
      if (!lifetime.signal.aborted)
        void connection.sendNotification('event', message.params).catch(lost);
    },
    {
      automated,
      acceptsFollowUps: () => initialized,
      resolveProfiles: automated
        ? (origins, roles) =>
            privateRequest<string>({ origins, roles }, 'HTTP_AUTH_UNAVAILABLE')
        : undefined,
      agent,
      drafts: process.env.EVIDENCE_DRAFTS_DIR,
      templates: templates ?? process.env.EVIDENCE_STARTERS_DIR,
    },
  );
  function handleError(error: unknown) {
    if (error instanceof ResponseError) return error;
    const message = error instanceof Error ? error.message : '';
    const code =
      error instanceof EditorError
        ? error.code
        : /^[A-Z][A-Z_]+$/.test(message)
          ? message
          : message.startsWith('WORKSPACE_BUSY:')
            ? 'WORKSPACE_BUSY'
            : 'OPERATION_FAILED';
    return rpcError(
      -32001,
      code,
      error instanceof EditorError ? error.currentRevision : undefined,
    );
  }
  const handshakeTimer = setTimeout(() => {
    failed = true;
    reader.stop();
    void rejectFrame(null, -32004, 'HANDSHAKE_TIMEOUT').catch(lost);
  }, handshakeMs);
  async function dispatch(
    method: string,
    raw: object,
    token: CancellationToken,
  ) {
    const { transferId: rawTransferId, ...params } = raw as Record<
      string,
      unknown
    >;
    let request: Request;
    let transferKey: string | undefined;
    try {
      request = parseRequest(method, params);
      if (rawTransferId !== undefined) {
        if (!('sessionId' in request.params))
          return rpcError(-32602, 'INVALID_PARAMS');
        transferKey = transferId.parse(rawTransferId);
      }
    } catch {
      return rpcError(-32602, 'INVALID_PARAMS');
    }
    if (request.method === 'initialize') {
      if (initialized) return rpcError(-32600, 'ALREADY_INITIALIZED');
      if (!isCurrentVersion(request.params.version))
        return rpcError(-32004, 'PROTOCOL_VERSION_MISMATCH');
      if (request.params.buildId && request.params.buildId !== buildId)
        return rpcError(-32000, 'BUILD_MISMATCH');
      if (automated) supported = [...capabilities, 'workspace.detach'];
      initialized = true;
      clearTimeout(handshakeTimer);
      return {
        version: VERSION,
        buildId,
        capabilities: supported,
        maxFrameBytes: MAX_FRAME_BYTES,
      };
    }
    if (!initialized) return rpcError(-32002, 'NOT_INITIALIZED');
    const control = isControlMethod(method);
    if (stopped || (closing && !control))
      return rpcError(-32001, 'HOST_CLOSING');
    if (request.method === 'shutdown') {
      closing = true;
      try {
        await Promise.allSettled(active);
        await host.shutdown();
        stopped = true;
        return {};
      } catch (error) {
        return handleError(error);
      } finally {
        closing = false;
      }
    }
    if (!supported.includes(request.method))
      return rpcError(-32601, 'METHOD_NOT_FOUND');
    const slot = admission.get(raw)!;
    const { size } = slot;
    if (
      calls >= (control ? 64 : 56) ||
      retained + size > (control ? 9 : 8) * MAX_FRAME_BYTES
    )
      return rpcError(-32003, 'SERVER_BUSY');
    if (transferKey && transfers.has(transferKey))
      return rpcError(-32602, 'TRANSFER_ID_REUSED');
    if (transferKey) transfers.add(transferKey);
    calls++;
    retained += size;
    const controller = new AbortController();
    const cancellation = token.onCancellationRequested(() =>
      controller.abort(),
    );
    if (token.isCancellationRequested) controller.abort();
    const signal = AbortSignal.any([controller.signal, lifetime.signal]);
    slot.settle = () => {
      cancellation.dispose();
      if (transferKey) transfers.delete(transferKey);
      calls--;
      retained -= size;
    };
    try {
      if (signal.aborted) return rpcError(-32800, 'REQUEST_CANCELLED');
      const result = await host.handle(request, signal);
      // An accepted task or committed mutation may have a receipt even after
      // cancellation. Keep the receipt so the caller can reconcile it.
      return await sendResult(
        transferKey,
        request,
        parseResult(result, request),
        signal,
        (release) => {
          slot.releaseTransfer = release;
        },
      );
    } catch (error) {
      if (signal.aborted && error === signal.reason)
        return rpcError(-32800, 'REQUEST_CANCELLED');
      return handleError(error);
    }
  }
  for (const method of methods)
    connection.onRequest(method, (params: object, token: CancellationToken) =>
      dispatch(method, params, token),
    );
  connection.onRequest(() =>
    initialized
      ? rpcError(-32601, 'METHOD_NOT_FOUND')
      : rpcError(-32002, 'NOT_INITIALIZED'),
  );
  if (automated) process.once('disconnect', disconnect);
  connection.listen();
  try {
    await reader.finished.catch(async (error: Error) => {
      failed = true;
      lifetime.abort(error);
      const code =
        error.message === 'PROTOCOL_VERSION_MISMATCH' ? -32004 : -32600;
      await rejectFrame(null, code, error.message).catch(lost);
    });
    await Promise.allSettled(active);
    if (!initialized) failed = true;
    if (!stopped) {
      try {
        await host.shutdown();
      } catch {
        failed = true;
        await host.shutdown(true);
      }
    }
    await writer.drain();
    return failed ? 1 : 0;
  } finally {
    clearTimeout(handshakeTimer);
    if (automated) process.off('disconnect', disconnect);
    connection.dispose();
  }
}
