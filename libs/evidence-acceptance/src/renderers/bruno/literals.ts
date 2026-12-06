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

export const block = (name: string, lines: readonly string[]) =>
  `${name} {\n${lines.map((line) => `  ${line}`).join('\n')}\n}`;

export const file = (...blocks: string[]) => `${blocks.join('\n\n')}\n`;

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

// Inline Bru values must not be able to create another line/block or silently trim data.
export function singleLine(value: string, label: string, ref: string): string {
  if (
    !value ||
    value.trim() !== value ||
    /[\r\n\t\u2028\u2029]/.test(value) ||
    value.startsWith("'''")
  )
    unsupported(ref, `${label} must be a Bru single-line value`);
  return value;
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
