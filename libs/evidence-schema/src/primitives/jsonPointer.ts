import jsonPatch from 'fast-json-patch';

export const {
  escapePathComponent: escapeJsonPointerSegment,
  unescapePathComponent: unescapeJsonPointerSegment,
} = jsonPatch;
export const encodeUriJsonPointerSegment = (key: string) =>
  encodeURIComponent(escapeJsonPointerSegment(key));
export const decodeUriJsonPointerSegment = (key: string) =>
  unescapeJsonPointerSegment(decodeURIComponent(key));
