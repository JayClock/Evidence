export const ordinal = (index: number) => String(index + 1).padStart(3, '0');

export const normalizeTag = (tag: string) =>
  tag
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');

export const compareText = (a: string, b: string) =>
  a < b ? -1 : a > b ? 1 : 0;

export const entries = <T>(record: Record<string, T>) =>
  Object.entries(record).sort(([a], [b]) => compareText(a, b));

export const unsupported = (ref: string, reason: string): never => {
  throw new Error(`BRUNO_UNSUPPORTED: ${ref}: ${reason}`);
};

/** Generated expressions are compiler-owned; example values must stay literal. */
export function assertLiteralData(
  value: unknown,
  delimiter: string,
  ref: string,
): void {
  if (JSON.stringify(value).includes(delimiter)) {
    throw new Error(
      `TEST_TEMPLATE_UNSUPPORTED: ${ref}: literal data contains reserved delimiter '${delimiter}'`,
    );
  }
}

export function literal(value: unknown, ref: string, indent?: number): string {
  return JSON.stringify(
    value,
    (_key, item: unknown) => {
      if (
        typeof item === 'number' &&
        (!Number.isFinite(item) ||
          (Number.isInteger(item) && !Number.isSafeInteger(item)))
      )
        unsupported(ref, 'unsafe numeric literal; use an exact decimal string');
      if (
        item === undefined ||
        typeof item === 'bigint' ||
        typeof item === 'function' ||
        typeof item === 'symbol'
      )
        unsupported(ref, 'expected a JSON literal');
      return item;
    },
    indent,
  );
}
