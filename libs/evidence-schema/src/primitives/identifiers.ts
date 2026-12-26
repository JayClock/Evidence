import { z } from 'zod';

/** ASCII slug for schema identifiers; empty if the label has no ASCII alphanumerics. */
export const slugifyIdentifier = (label: string): string =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Identifier grammar shared by all objects in the model source tree.
 *
 * These patterns are the single source of truth for the schema package and are
 * reused by the model core and the disk adapter.
 */
/** Model, relationship, rule and story IDs, and entity business keys: `context.product-procurement`. */
export const DOMAIN_ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;

/** Attribute names stay lower snake_case: `confirmed_at`, `total_minor_units`. */
export const ATTRIBUTE_NAME_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

/** CEL variable aliases declared in `rule.bindings`, e.g. `request`. */
export const CEL_VARIABLE_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const ENTITY_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const EntityIdSchema = z.string().length(36).regex(ENTITY_ID_PATTERN);

export const DomainIdSchema = z.string().regex(DOMAIN_ID_PATTERN);
export const AttributeNameSchema = z.string().regex(ATTRIBUTE_NAME_PATTERN);
export const CelVariableNameSchema = z.string().regex(CEL_VARIABLE_PATTERN);

export function isDomainId(value: unknown): value is string {
  return DomainIdSchema.safeParse(value).success;
}

export function isAttributeName(value: unknown): value is string {
  return AttributeNameSchema.safeParse(value).success;
}

export function isCelVariableName(value: unknown): value is string {
  return CelVariableNameSchema.safeParse(value).success;
}
