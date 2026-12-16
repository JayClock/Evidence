const writeStyle = {
  color: '#b45309',
  backgroundColor: '#fffbeb',
  borderColor: '#fde68a',
} as const;

export const HTTP_METHOD_STYLES = {
  GET: {
    color: '#1d4ed8',
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  POST: {
    color: '#15803d',
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  PUT: writeStyle,
  PATCH: writeStyle,
  DELETE: {
    color: '#b91c1c',
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  fallback: {
    color: '#334155',
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
  },
} as const;

export function httpMethodStyle(method: string) {
  const key = method.toUpperCase();
  return Object.hasOwn(HTTP_METHOD_STYLES, key)
    ? HTTP_METHOD_STYLES[key as keyof typeof HTTP_METHOD_STYLES]
    : HTTP_METHOD_STYLES.fallback;
}
