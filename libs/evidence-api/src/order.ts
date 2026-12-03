/** Code-point ordering: the strings compared directly, with no locale collation. */
export const compareText = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;
