/** Substitute story IDs in values while preserving object keys and JSON types. */
export function bindEvidenceIds<T>(
  value: T,
  ids: ReadonlyMap<string, string>,
): T {
  const bind = (item: unknown): unknown => {
    if (typeof item === 'string') return ids.get(item) ?? item;
    if (Array.isArray(item)) return item.map(bind);
    if (item !== null && typeof item === 'object')
      return Object.fromEntries(
        Object.entries(item).map(([key, entry]) => [key, bind(entry)]),
      );
    return item;
  };
  return ids.size ? (bind(value) as T) : value;
}
