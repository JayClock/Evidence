import { ReadStorySchema } from './readStory.js';
import { z } from 'zod';
import { DomainIdSchema } from '../primitives/identifiers.js';
import { EntityIdSchema, EntityASTSchema } from './entity.js';
import { RelationshipASTSchema } from './relationship.js';
import { DomainStoryASTSchema } from './story.js';
import { AggregateStorySchema } from './domainStory.js';
import { DomainJourneyASTSchema } from './journey.js';
import { AssumptionSchema, DisputePlaybackSchema } from './storyReview.js';
import { RuleASTSchema } from './rule.js';

export const FM_RULE_LANGUAGE = 'CEL' as const;

export const DomainModelManifestSchema = z
  .object({
    type: z.literal('fm_model'),
    id: DomainIdSchema,
    name: z.string().min(1),
    ruleLanguage: z.literal(FM_RULE_LANGUAGE),
    entryContextRefs: z.array(EntityIdSchema),
    description: z.string().min(1).optional(),
  })
  .strict();

export const DomainModelDocumentSyntaxSchema = z
  .object({
    manifest: DomainModelManifestSchema,
    entities: z.array(EntityASTSchema),
    relationships: z.array(RelationshipASTSchema),
    rules: z.array(RuleASTSchema),
    stories: z.array(DomainStoryASTSchema),
    readStories: z.array(ReadStorySchema),
    domainStories: z.array(AggregateStorySchema).optional(),
    journeys: z.array(DomainJourneyASTSchema).default([]),
    assumptions: z.array(AssumptionSchema).optional(),
    disputes: z.array(DisputePlaybackSchema).optional(),
    readme: z.string().optional(),
  })
  .strict();

export type DomainModelManifest = z.infer<typeof DomainModelManifestSchema>;
export type DomainModelDocument = z.infer<
  typeof DomainModelDocumentSyntaxSchema
>;

export const EMPTY_MODEL_MANIFEST: DomainModelManifest = {
  type: 'fm_model',
  id: 'untitled',
  name: 'Untitled model',
  ruleLanguage: FM_RULE_LANGUAGE,
  entryContextRefs: [],
};

export function createEmptyDomainModel(
  manifest: Partial<DomainModelManifest> = {},
): DomainModelDocument {
  return {
    manifest: { ...EMPTY_MODEL_MANIFEST, ...manifest },
    entities: [],
    relationships: [],
    rules: [],
    stories: [],
    readStories: [],
    journeys: [],
  };
}

/** Cheap shape guard used before strict validation runs. */
export function isDomainModelDocumentShape(
  value: unknown,
): value is DomainModelDocument {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.manifest === 'object' &&
    candidate.manifest !== null &&
    Array.isArray(candidate.entities) &&
    Array.isArray(candidate.relationships) &&
    Array.isArray(candidate.rules) &&
    Array.isArray(candidate.stories) &&
    Array.isArray(candidate.readStories) &&
    Array.isArray(candidate.journeys)
  );
}

export function isDomainModelManifest(
  value: unknown,
): value is DomainModelManifest {
  return DomainModelManifestSchema.safeParse(value).success;
}
