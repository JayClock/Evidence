/** The concrete JSONPath fields and indices shared by wire examples and executable assertions. */
export function parseResponsePath(path: string): (string | number)[] {
  if (!path.startsWith('$'))
    throw new Error(`invalid response JSONPath ${JSON.stringify(path)}`);
  const segments: (string | number)[] = [];
  let rest = path.slice(1);
  while (rest) {
    const segment =
      /^(?:\.([\p{L}_][\p{L}\p{N}_-]*)|\[(?:(0|[1-9]\d*)|("(?:[^"\\]|\\.)*")|'((?:[^'\\]|\\['\\])*)')\])/u.exec(
        rest,
      );
    if (!segment)
      throw new Error(
        `expected a single-node JSONPath, got ${JSON.stringify(path)}`,
      );
    const [, dot, index, quoted, single] = segment;
    if (index !== undefined && !Number.isSafeInteger(Number(index)))
      throw new Error(`unsafe JSONPath index in ${JSON.stringify(path)}`);
    let key: string;
    try {
      key =
        dot ??
        index ??
        (quoted === undefined
          ? (single ?? '').replace(/\\(['\\])/g, '$1')
          : (JSON.parse(quoted) as string));
    } catch {
      throw new Error(`invalid response JSONPath ${JSON.stringify(path)}`);
    }
    segments.push(index === undefined ? key : Number(index));
    rest = rest.slice(segment[0].length);
  }
  return segments;
}

/** Only traverse own fields of JSON data, never inherited properties. */
export function readResponseField(
  value: unknown,
  key: string | number,
): unknown {
  return value !== null &&
    typeof value === 'object' &&
    Object.hasOwn(value, key)
    ? Reflect.get(value, key)
    : undefined;
}

export function readResponsePath(body: unknown, path: string): unknown {
  return parseResponsePath(path).reduce(readResponseField, body);
}
