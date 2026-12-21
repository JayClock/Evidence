import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  chunk,
  event,
  handshake,
  MAX_FRAME_BYTES,
  parseRequest,
  parseResponse,
  VERSION,
  type Method,
  type Request,
} from '@evidence/protocol';
export type RuntimeEvent = ReturnType<typeof event.parse>['params'];
type Result = Record<string, unknown>;
type Waiter = {
  request: Request;
  resolve: (result: Result) => void;
  reject: (reason: Error) => void;
  timer: NodeJS.Timeout;
};
export interface CliOptions {
  directory: string;
  executable: string;
  drafts: string;
  resolveProfiles?: (origins: string[], roles: string[]) => Promise<string>;
  resolveLaunchSpec?: (directory: string) => Promise<unknown>;
  native: string;
  onEvent?: (event: RuntimeEvent) => void;
  onExit?: () => void;
  buildId?: string;
}
const digest = (data: Buffer | string) =>
  createHash('sha256').update(data).digest('hex');
export async function launchCli(options: CliOptions) {
  const { directory, executable, drafts, native } = options;
  if (![directory, executable, drafts, native].every((p) => path.isAbsolute(p)))
    throw Error('INVALID_HOST_PATH');
  const file = (name: string) => readFileSync(path.join(directory, name));
  const deployment = JSON.parse(file('deployment.json').toString());
  const { buildId, ...metadata } = JSON.parse(
    file('dist/host.json').toString(),
  );
  if (
    deployment.platform !== process.platform ||
    deployment.arch !== process.arch ||
    deployment.buildId !== buildId ||
    digest(JSON.stringify(metadata)) !== buildId ||
    metadata.protocol.major !== VERSION.major ||
    metadata.protocol.minor !== VERSION.minor
  )
    throw Error('HOST_INCOMPATIBLE');
  for (const name of [
    'dist/cli.js',
    ...['blank', 'procurement', 'subscription', 'service_blueprint'].map(
      (id) => `dist/starter-models/${id}.json`,
    ),
    'scalar/scalar.js',
    'scalar/scalar.LICENSE.txt',
  ])
    if (digest(file(name)) !== metadata.files[name])
      throw Error('HOST_RESOURCE_MISMATCH');
  const env: NodeJS.ProcessEnv = {
    ELECTRON_RUN_AS_NODE: '1',
    EVIDENCE_DESKTOP_HOST: '1',
    EVIDENCE_DRAFTS_DIR: drafts,
    EVIDENCE_OASDIFF_BIN: native,
    PATH: '',
  };
  for (const key of [
    'HOME',
    'USERPROFILE',
    'SystemRoot',
    'TEMP',
    'TMPDIR',
    'TMP',
    'LANG',
    'LC_ALL',
  ])
    if (process.env[key]) env[key] = process.env[key];
  const child = spawn(
    executable,
    [path.join(directory, 'dist/cli.js'), 'app-server', '--stdio'],
    {
      env,
      cwd: directory,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore', 'ipc'],
    },
  );
  if (!child.stdin || !child.stdout) {
    child.kill();
    throw Error('CLI_PIPE_UNAVAILABLE');
  }
  const { stdin: input, stdout: output } = child;
  child.on('message', (value: unknown) => {
    const { id, directory, origins, roles } = value as {
      id: string;
      directory?: string;
      origins?: string[];
      roles?: string[];
    };
    if (typeof id !== 'string') return;
    const reply = (selection?: unknown) => {
      if (child.connected) child.send({ id, selection }, () => undefined);
    };
    if (Array.isArray(origins) && Array.isArray(roles)) {
      void Promise.resolve()
        .then(() => options.resolveProfiles?.(origins, roles) ?? '')
        .then(reply, () => reply());
      return;
    }
    if (typeof directory !== 'string' || !path.isAbsolute(directory)) return;
    void Promise.resolve()
      .then(() => options.resolveLaunchSpec?.(directory))
      .then(reply, () => reply());
  });
  const waiting = new Map<number, Waiter>();
  let id = 0,
    dead = false;
  const exit = new Promise<void>((resolve) =>
    child.once('close', () => resolve()),
  );
  function lost() {
    if (dead) return;
    dead = true;
    for (const w of waiting.values()) {
      clearTimeout(w.timer);
      w.reject(Error('CLI_DISCONNECTED_RESULT_UNKNOWN'));
    }
    waiting.clear();
    child.kill();
    options.onExit?.();
  }
  child.once('error', lost);
  child.once('close', lost);
  input.on('error', lost);
  output.on('error', lost);
  let parts: Buffer[] = [];
  let key = '';
  function receive(input: Buffer) {
    let data = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(input),
    );
    if (data.method === 'event') {
      options.onEvent?.(event.parse(data).params);
      return;
    }
    if (data.method === 'chunk') {
      const { id, ...body } = data.params;
      const c = chunk.parse(body);
      const current = JSON.stringify([
        id,
        c.sessionId,
        c.revision,
        c.count,
        c.sha256,
      ]);
      if (
        !waiting.has(id) ||
        c.count > 128 ||
        c.index !== parts.length ||
        (parts.length && key !== current)
      )
        throw Error('INVALID_CHUNK');
      key = current;
      const part = Buffer.from(c.content, 'base64');
      if (part.length > 1024 * 1024) throw Error('CHUNK_TOO_LARGE');
      parts.push(part);
      if (parts.length < c.count) return;
      const buffer = Buffer.concat(parts);
      parts = [];
      if (digest(buffer) !== c.sha256) throw Error('CHUNK_CORRUPT');
      data = JSON.parse(buffer.toString());
      if (
        data.id !== id ||
        data.result?.sessionId !== c.sessionId ||
        data.result?.revision !== c.revision
      )
        throw Error('CHUNK_MISMATCH');
    }
    const w = waiting.get(data.id);
    if (!w) throw Error('UNKNOWN_RESPONSE');
    const response = parseResponse(data, w.request);
    clearTimeout(w.timer);
    waiting.delete(data.id);
    if ('error' in response)
      w.reject(
        Object.assign(Error(response.error.message), response.error.data),
      );
    else w.resolve(response.result);
  }
  const frame = Buffer.allocUnsafe(MAX_FRAME_BYTES);
  let length = 0;
  output.on('data', (bytes: Buffer) => {
    try {
      for (let i = 0; i < bytes.length; ) {
        const n = bytes.indexOf(10, i);
        const end = n < 0 ? bytes.length : n;
        if (length + end - i > frame.length) throw Error('FRAME_TOO_LARGE');
        length += bytes.copy(frame, length, i, end);
        i = end + 1;
        if (n >= 0) {
          receive(frame.subarray(0, length));
          length = 0;
        }
      }
    } catch {
      lost();
    }
  });
  let supported: Method[] = ['initialize'];
  async function call(method: Method, params: unknown = {}): Promise<Result> {
    if (dead) throw Error('CLI_DISCONNECTED');
    if (!supported.includes(method)) throw Error('CAPABILITY_UNAVAILABLE');
    if (waiting.size >= 64 || input.writableLength > MAX_FRAME_BYTES)
      throw Error('CLI_BUSY');
    const request = parseRequest({
      jsonrpc: '2.0',
      id: ++id,
      method,
      params: JSON.parse(JSON.stringify(params)),
    });
    const line = JSON.stringify(request);
    if (Buffer.byteLength(line) > MAX_FRAME_BYTES)
      throw Error('FRAME_TOO_LARGE');
    return new Promise((resolve, reject) => {
      waiting.set(id, {
        request,
        resolve,
        reject,
        timer: setTimeout(lost, method === 'initialize' ? 15000 : 120000),
      });
      input.write(line + '\n');
    });
  }
  try {
    supported = handshake.parse(
      await call('initialize', {
        version: VERSION,
        buildId: options.buildId ?? buildId,
      }),
    ).capabilities;
    for (const method of [
      'workspace.open',
      'workspace.close',
      'workspace.detach',
      'workspace.snapshot',
      'workspace.flush',
      'shutdown',
    ] as const)
      if (!supported.includes(method)) throw Error('HOST_INCOMPATIBLE');
  } catch (error) {
    lost();
    await exit;
    throw error;
  }
  return {
    call,
    pid: child.pid,
    exit,
    async shutdown() {
      if (!dead) await call('shutdown');
      input.end();
      await exit;
    },
  };
}
