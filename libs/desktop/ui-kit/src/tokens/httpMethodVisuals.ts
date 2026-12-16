import { graph, visuals } from './theme.generated.ts';

const writeStyle = {
  color: visuals.http_put_text,
  backgroundColor: visuals.http_put_bg,
  borderColor: visuals.http_put_border,
} as const;
export const HTTP_METHOD_STYLES = {
  GET: {
    color: visuals.http_get_text,
    backgroundColor: visuals.http_get_bg,
    borderColor: visuals.http_get_border,
  },
  POST: {
    color: visuals.http_post_text,
    backgroundColor: visuals.http_post_bg,
    borderColor: visuals.http_post_border,
  },
  DELETE: {
    color: visuals.http_delete_text,
    backgroundColor: visuals.http_delete_bg,
    borderColor: visuals.http_delete_border,
  },
  fallback: {
    color: graph.http_fallback_text,
    backgroundColor: graph.http_fallback_bg,
    borderColor: graph.http_fallback_border,
  },
  PUT: writeStyle,
  PATCH: writeStyle,
} as const;

export function httpMethodStyle(method: string) {
  const key = method.toUpperCase();
  return Object.hasOwn(HTTP_METHOD_STYLES, key)
    ? HTTP_METHOD_STYLES[key as keyof typeof HTTP_METHOD_STYLES]
    : HTTP_METHOD_STYLES.fallback;
}
