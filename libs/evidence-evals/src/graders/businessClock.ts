export function shift(start: string, milliseconds: number) {
  const offset = start.match(/(Z|[+-]\d\d:\d\d)$/iu)?.[0];
  if (!offset) throw new Error('unsupported: timestamp without UTC offset');
  const local = Date.parse(start.slice(0, -offset.length) + 'Z');
  return new Date(local + milliseconds).toISOString().slice(0, -1) + offset;
}
