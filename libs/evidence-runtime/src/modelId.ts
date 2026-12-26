import { slugifyIdentifier } from '@evidence/schema';

/** Derive a valid manifest id when the caller does not supply one. */
export const deriveModelId = (label: string, now = Date.now()): string => {
  const slug = slugifyIdentifier(label);
  if (!slug) return `model-${now.toString(36)}`;
  return /^[a-z]/.test(slug) ? slug : `model-${slug}`;
};
