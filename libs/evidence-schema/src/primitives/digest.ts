import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

/** Lowercase SHA-256 hex over the exact bytes (UTF-8 for strings). */
export const digestBytes = (content: string | Uint8Array): string =>
  bytesToHex(
    sha256(
      typeof content === 'string'
        ? new TextEncoder().encode(content)
        : // A Node Buffer may come from another realm (e.g. Electron or jsdom).
          new Uint8Array(
            content.buffer,
            content.byteOffset,
            content.byteLength,
          ),
    ),
  );
