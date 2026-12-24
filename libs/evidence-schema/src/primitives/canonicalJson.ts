export function writeCanonicalJson(
  value: unknown,
  write: (chunk: string) => void,
): void {
  const ancestors = new Set<object>();
  const tokens: string[] = [];
  function emit(token: string) {
    tokens.push(token);
    if (tokens.length === 8192) {
      write(tokens.join(''));
      tokens.length = 0;
    }
  }

  function visit(item: unknown, key?: string, comma = false): boolean {
    if (
      item &&
      typeof item === 'object' &&
      'toJSON' in item &&
      typeof item.toJSON === 'function'
    )
      item = item.toJSON();
    if (
      typeof item === 'undefined' ||
      typeof item === 'function' ||
      typeof item === 'symbol'
    ) {
      if (key !== undefined) return false;
      item = null;
    }
    if (comma) emit(',');
    if (key !== undefined) {
      emit(JSON.stringify(key));
      emit(':');
    }
    if (item === null || typeof item !== 'object') {
      emit(JSON.stringify(item));
      return true;
    }
    if (ancestors.has(item))
      throw new TypeError('Converting circular structure to JSON');
    ancestors.add(item);
    if (Array.isArray(item)) {
      emit('[');
      for (let i = 0; i < item.length; i++) visit(item[i], undefined, i !== 0);
      emit(']');
    } else {
      emit('{');
      let hasMember = false;
      for (const name of Object.keys(item).sort()) {
        if (visit((item as Record<string, unknown>)[name], name, hasMember))
          hasMember = true;
      }
      emit('}');
    }
    ancestors.delete(item);
    return true;
  }
  visit(value);
  if (tokens.length) write(tokens.join(''));
}

/** Stable, compact JSON for synchronous hashes; non-JSON root values become null. */
export function compactCanonicalJson(value: unknown): string {
  let text = '';
  writeCanonicalJson(value, (chunk) => {
    text += chunk;
  });
  return text;
}

/** Stable persisted JSON: two-space indentation and exactly one final newline. */
export const prettyCanonicalJson = (value: unknown): string =>
  `${JSON.stringify(JSON.parse(compactCanonicalJson(value)), null, 2)}\n`;
