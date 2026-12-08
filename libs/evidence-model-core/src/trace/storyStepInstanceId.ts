import { DOMAIN_ID_PATTERN } from '@evidence-poc/evidence-schema';

/** Replay a documented identity when present, otherwise use the stable story reference. */
export function storyStepInstanceId(
  ref: string,
  values: Readonly<Record<string, unknown>>,
): string {
  if (typeof values.id === 'string' && values.id.length > 0) return values.id;
  // Canonical references contain '#', which is outside the modeled ID grammar.
  return DOMAIN_ID_PATTERN.test(ref)
    ? ref
    : `story-${Array.from(ref, (char) => char.codePointAt(0)!.toString(16)).join('-')}`;
}
