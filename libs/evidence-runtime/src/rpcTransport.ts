import {
  AbstractMessageReader,
  AbstractMessageWriter,
  StreamMessageWriter,
  type DataCallback,
  type Message,
} from 'vscode-jsonrpc/node';
import {
  MAX_CHUNKS,
  CHUNK_BYTES,
  MAX_FRAME_BYTES,
  MAX_HEADER_BYTES,
} from '@evidence/protocol';
import { setImmediate } from 'node:timers/promises';
import type { Readable, Writable } from 'node:stream';

export type Frame = { bytes: number } & (
  | { value: unknown }
  | { error: 'PARSE_ERROR' }
);

// The stock reader buffers arbitrary headers and allocates using the declared
// length. Validate the header before allocating any body storage.
export async function* readFrames(input: Readable): AsyncGenerator<Frame> {
  const header = Buffer.allocUnsafe(MAX_HEADER_BYTES);
  const prefix = 'content-length:';
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let headerLength = 0;
  let body: Buffer | undefined;
  let bodyLength = 0;
  for await (const bytes of input) {
    if (!Buffer.isBuffer(bytes)) throw Error('INVALID_FRAME');
    for (let offset = 0; offset < bytes.length; ) {
      if (!body) {
        const byte = bytes[offset++];
        if (headerLength === header.length) throw Error('HEADER_TOO_LARGE');
        if (
          headerLength < prefix.length &&
          (byte >= 65 && byte <= 90 ? byte + 32 : byte) !==
            prefix.charCodeAt(headerLength)
        )
          throw Error('PROTOCOL_VERSION_MISMATCH');
        header[headerLength++] = byte;
        if (
          headerLength < 4 ||
          header.readUInt32BE(headerLength - 4) !== 0x0d0a0d0a
        )
          continue;
        const length = /^Content-Length: *([0-9]+) *\r\n\r\n$/i.exec(
          header.toString('latin1', 0, headerLength),
        );
        if (!length) throw Error('INVALID_FRAME');
        const size = Number(length[1]);
        if (size > MAX_FRAME_BYTES) throw Error('FRAME_TOO_LARGE');
        if (size === 0) throw Error('INVALID_FRAME');
        body = Buffer.allocUnsafe(size);
        bodyLength = 0;
        headerLength = 0;
      }
      const end = Math.min(bytes.length, offset + body.length - bodyLength);
      bodyLength += bytes.copy(body, bodyLength, offset, end);
      offset = end;
      if (bodyLength === body.length) {
        let value: unknown;
        try {
          value = JSON.parse(decoder.decode(body));
        } catch {
          yield { bytes: bodyLength, error: 'PARSE_ERROR' } as const;
          body = undefined;
          continue;
        }
        yield { bytes: bodyLength, value };
        body = undefined;
      }
    }
  }
  if (headerLength || body) throw Error('TRUNCATED_FRAME');
}

type Receive = (
  frame: Frame,
) => Message | undefined | Promise<Message | undefined>;

export class BoundedReader extends AbstractMessageReader {
  #finished?: Promise<void>;
  #stopped = false;

  get finished() {
    if (!this.#finished) throw Error('READER_NOT_LISTENING');
    return this.#finished;
  }

  constructor(
    private readonly input: Readable,
    private readonly receive: Receive,
  ) {
    super();
  }

  listen(callback: DataCallback) {
    this.#finished = this.#read(callback);
    return { dispose: () => this.stop() };
  }

  async #read(callback: DataCallback) {
    try {
      for await (const frame of readFrames(this.input)) {
        if (this.#stopped) break;
        const message = await this.receive(frame);
        if (message) {
          callback(message);
          // MessageConnection schedules dispatch on setImmediate. Feed the next
          // frame after dispatch so its internal queue cannot retain a burst.
          await setImmediate();
        }
        if (this.#stopped) break;
      }
    } catch (error) {
      if (!this.#stopped) throw error;
    }
  }

  stop() {
    this.#stopped = true;
    this.input.destroy();
  }
}

const OUTPUT_BYTES = MAX_CHUNKS * CHUNK_BYTES;

export class BoundedWriter extends AbstractMessageWriter {
  readonly #stream: StreamMessageWriter;
  readonly #transferFrames = new WeakSet<object>();
  #encoded?: Buffer;
  #timer?: NodeJS.Timeout;
  readonly #abort = new AbortController();
  #tail = Promise.resolve();
  #pending = 0;
  #frames = 0;
  #bytes = 0;

  constructor(
    private readonly output: Writable,
    private readonly slowMs = 5000,
  ) {
    super();
    this.#stream = new StreamMessageWriter(output, {
      contentTypeEncoder: {
        name: 'application/json',
        encode: async () => {
          // vscode-jsonrpc schedules each write on setImmediate. Time the pipe
          // only once that turn starts, after any synchronous projection work.
          this.#abort.signal.throwIfAborted();
          this.#timer = setTimeout(
            () => this.abort(Error('OUTPUT_TIMEOUT')),
            this.slowMs,
          );
          return this.#encoded!;
        },
      },
    });
    output.on('error', this.#failed);
    output.once('close', this.#closed);
  }

  readonly #failed = (error: Error) => this.abort(error);
  readonly #closed = () => {
    if (this.#pending) this.abort(Error('OUTPUT_CLOSED'));
    else this.fireClose();
  };

  abort(error: Error) {
    if (this.#abort.signal.aborted) return;
    this.#abort.abort(error);
    this.output.destroy();
    this.fireError(error);
  }

  reserve(frames: number, bytes: number) {
    if (
      this.#frames + frames > MAX_CHUNKS ||
      this.#bytes + bytes > OUTPUT_BYTES
    )
      return undefined;
    this.#frames += frames;
    this.#bytes += bytes;
    return () => {
      this.#frames -= frames;
      this.#bytes -= bytes;
    };
  }

  // vscode-jsonrpc uses this payload in the notification or response envelope.
  transferFrame<T extends object>(payload: T): T {
    this.#transferFrames.add(payload);
    return payload;
  }

  write<M extends Message>(message: M): Promise<void> {
    if (this.#abort.signal.aborted)
      return Promise.reject(this.#abort.signal.reason);
    if (this.output.destroyed) return Promise.reject(Error('OUTPUT_CLOSED'));
    const json = JSON.stringify(message);
    const bytes = Buffer.byteLength(json);
    if (bytes > MAX_FRAME_BYTES)
      return Promise.reject(Error('FRAME_TOO_LARGE'));
    const { params, result } = message as Message & {
      params?: object;
      result?: object;
    };
    const covered =
      (params && this.#transferFrames.delete(params)) ||
      (result && this.#transferFrames.delete(result));
    const release = covered ? undefined : this.reserve(1, bytes);
    if (!covered && !release) {
      const error = Error('OUTPUT_LIMIT');
      this.abort(error);
      return Promise.reject(error);
    }
    this.#pending++;
    const done = this.#tail
      .then(() => this.#write(message, json))
      .finally(() => {
        this.#pending--;
        release?.();
      });
    this.#tail = done.catch(() => undefined);
    return done;
  }

  async #write(message: Message, json: string) {
    const { signal } = this.#abort;
    signal.throwIfAborted();
    this.#encoded = Buffer.from(json);
    const cleanup = new AbortController();
    const aborted = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {
        once: true,
        signal: cleanup.signal,
      });
    });
    try {
      await Promise.race([this.#stream.write(message), aborted]);
    } catch (error) {
      this.abort(error instanceof Error ? error : Error('OUTPUT_CLOSED'));
      throw error;
    } finally {
      this.#encoded = undefined;
      clearTimeout(this.#timer);
      this.#timer = undefined;
      cleanup.abort();
    }
  }

  drain() {
    return this.#tail;
  }

  end() {
    this.output.end();
  }

  override dispose() {
    this.output.off('error', this.#failed);
    this.output.off('close', this.#closed);
    this.#stream.dispose();
    super.dispose();
  }
}
