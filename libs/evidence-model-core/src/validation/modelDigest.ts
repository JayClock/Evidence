import {
  compactCanonicalJson,
  digestBytes,
} from '@evidence-poc/evidence-schema';

/** Browser-safe, synchronous model hash. Keep the historical final newline. */
export const digestOf = (value: unknown): string =>
  `sha256:${digestBytes(`${compactCanonicalJson(value)}\n`)}`;
