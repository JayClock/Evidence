function markers(block: string) {
  const match =
    /^(<!-- ([A-Z][A-Z0-9_-]*):START -->)\r?\n[\s\S]*\r?\n(<!-- \2:END -->)$/.exec(
      block,
    );
  if (!match) throw new Error('Invalid managed section template');
  const start = Buffer.from(match[1]!);
  const end = Buffer.from(match[3]!);
  const bytes = Buffer.from(block);
  return { start, end, bytes };
}

function locate(file: Buffer, start: Buffer, end: Buffer) {
  const first = file.indexOf(start);
  const last = file.indexOf(end);
  if (first < 0 && last < 0) return { state: 'missing' } as const;
  if (
    first < 0 ||
    last < first + start.length ||
    file.indexOf(start, first + start.length) !== -1 ||
    file.indexOf(end, last + end.length) !== -1
  )
    return { state: 'malformed' } as const;
  return { state: 'found', first, last } as const;
}

/** Compare only the bytes between the two markers, never surrounding prose. */
export function verifyManagedSection(file: Buffer, block: string) {
  const { start, end, bytes } = markers(block);
  const location = locate(file, start, end);
  if (location.state === 'missing') return 'missing';
  if (location.state === 'malformed') return 'stale';
  return file
    .subarray(location.first + start.length, location.last)
    .equals(bytes.subarray(start.length, bytes.length - end.length))
    ? 'synchronized'
    : 'stale';
}

/** Append or replace a single owned block without transcoding the file. */
export function mergeManagedSection(file: Buffer, block: string): Buffer {
  const { start, end, bytes } = markers(block);
  const location = locate(file, start, end);
  if (location.state === 'malformed')
    throw new Error(
      'MANAGED_SECTION_MALFORMED: expected exactly one ordered marker pair',
    );
  if (location.state === 'found')
    return Buffer.concat([
      file.subarray(0, location.first),
      bytes,
      file.subarray(location.last + end.length),
    ]);
  const newline = file.at(-2) === 13 && file.at(-1) === 10 ? '\r\n' : '\n';
  const tail = file.subarray(-4).toString('ascii');
  const separator =
    !file.length || /\n\r?\n$/.test(tail)
      ? ''
      : file.at(-1) === 10
        ? newline
        : newline.repeat(2);
  return Buffer.concat([
    file,
    Buffer.from(separator),
    bytes,
    Buffer.from('\n'),
  ]);
}
