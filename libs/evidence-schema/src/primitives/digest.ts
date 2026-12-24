import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { writeCanonicalJson } from './canonicalJson.js';

const blockSize = 64 * 1024;

/** Hash canonical JSON tokens directly, including the persisted final LF. */
export function digestCanonicalJson(value: unknown): string {
  const hash = sha256.create();
  const encoder = new TextEncoder();
  writeCanonicalJson(value, (chunk) => hash.update(encoder.encode(chunk)));
  return bytesToHex(hash.update(encoder.encode('\n')).digest());
}

/** Lowercase SHA-256 hex over the exact bytes (UTF-8 for strings). */
export function digestBytes(content: string | Uint8Array): string {
  if (typeof content !== 'string') {
    // A Node Buffer may come from another realm (e.g. Electron or jsdom).
    const bytes = new Uint8Array(
      content.buffer,
      content.byteOffset,
      content.byteLength,
    );
    return bytesToHex(sha256(bytes));
  }
  const encoder = new TextEncoder();
  if (content.length <= blockSize)
    return bytesToHex(sha256(encoder.encode(content)));

  // Never allocate a second, file-sized UTF-8 buffer. encodeInto stops before
  // a partial code point and reports how many UTF-16 units it consumed.
  const hash = sha256.create();
  const buffer = new Uint8Array(blockSize);
  for (let offset = 0; offset < content.length; ) {
    const { read, written } = encoder.encodeInto(content.slice(offset), buffer);
    hash.update(buffer.subarray(0, written));
    offset += read;
  }
  return bytesToHex(hash.digest());
}
