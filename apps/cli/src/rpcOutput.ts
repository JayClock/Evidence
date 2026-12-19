import { chunk, MAX_FRAME_BYTES } from '@evidence/protocol';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import type { Writable } from 'node:stream';

const CHUNK_BYTES = 1024 * 1024;
const MAX_CHUNKS = 128;
const OUTPUT_BYTES = MAX_CHUNKS * CHUNK_BYTES;

/** One write lane for complete responses. Only the current chunk is base64 encoded. */
export function rpcOutput(output: Writable, disconnect: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  let tail = Promise.resolve();
  let frames = 0;
  let retained = 0;
  function lost() {
    if (signal.aborted) return;
    controller.abort();
    disconnect();
  }
  output.once('close', lost);
  output.on('error', lost);
  async function write(bytes: Buffer) {
    signal.throwIfAborted();
    if (output.destroyed) throw Error('OUTPUT_CLOSED');
    if (!output.write(bytes.toString('utf8') + '\n'))
      await once(output, 'drain', { signal });
  }
  function send(
    value: unknown,
    envelope?: { id: string | number; sessionId: unknown; revision: unknown },
  ) {
    const bytes = Buffer.from(JSON.stringify(value));
    const count =
      bytes.length <= MAX_FRAME_BYTES
        ? 1
        : Math.ceil(bytes.length / CHUNK_BYTES);
    if (count > 1 && (!envelope || count > MAX_CHUNKS))
      throw Error('FRAME_TOO_LARGE');
    if (frames + count > MAX_CHUNKS || retained + bytes.length > OUTPUT_BYTES)
      throw Error('OUTPUT_LIMIT');
    retained += bytes.length;
    frames += count;
    const result = tail
      .then(async () => {
        if (!envelope || count === 1) return write(bytes);
        const { id, sessionId, revision } = envelope;
        const sha256 = createHash('sha256').update(bytes).digest('hex');
        for (let index = 0; index < count; index++) {
          const content = bytes
            .subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES)
            .toString('base64');
          const params = {
            id,
            ...chunk.parse({
              sessionId,
              revision,
              index,
              count,
              sha256,
              content,
            }),
          };
          await write(
            Buffer.from(
              JSON.stringify({ jsonrpc: '2.0', method: 'chunk', params }),
            ),
          );
        }
      })
      .finally(() => {
        retained -= bytes.length;
        frames -= count;
      });
    tail = result.catch(lost);
    return result;
  }
  return {
    send,
    lost,
    async close() {
      await tail;
      output.off('close', lost);
      output.off('error', lost);
    },
  };
}
