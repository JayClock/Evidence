import { ReadStorySchema, ReadStoryStepSchema } from './model/readStory.js';
import { AggregateStorySchema } from './model/domainStory.js';
import { z } from 'zod';
import { workspaceConfigSchema } from './contracts/workspacePolicy.js';
import {
  DomainModelDocumentSyntaxSchema,
  DomainModelManifestSchema,
} from './model/document.js';
import {
  AttributeASTSchema,
  ContextEntitySchema,
  EntityASTSchema,
  EntityIdSchema,
  EvidenceEntitySchema,
  EVIDENCE_TIME_ATTRIBUTES,
  NamedEntitySchema,
  ParticipantEntitySchema,
  RoleEntitySchema,
  TimeRoleSchema,
} from './model/entity.js';
import {
  DomainJourneyASTSchema,
  JourneyPrerequisiteBindingSchema,
} from './model/journey.js';
import { RelationshipASTSchema } from './model/relationship.js';
import {
  REJECTION_ASSERTION_PATHS,
  RULE_REJECTION_CONTRACT,
  RULE_TRIGGER_EVENTS_BY_KIND,
  RuleASTSchema,
} from './model/rule.js';
import {
  DomainStoryASTSchema,
  DomainStoryASTSyntaxSchema,
  StoryExpectationSchema,
  StoryFixtureASTSchema,
  StoryStepASTSchema,
} from './model/story.js';
import {
  ATTRIBUTE_NAME_PATTERN,
  AttributeNameSchema,
  DOMAIN_ID_PATTERN,
  DomainIdSchema,
} from './primitives/identifiers.js';
import {
  AssumptionSchema,
  DisputePlaybackSchema,
} from './model/storyReview.js';
import { JsonObjectSchema } from './primitives/json.js';

const schemaBase = 'https://jayclock.dev/fm/';
const filenameOf = (name: string) => `${name}.schema.json`;

type Schema = z.core.JSONSchema.JSONSchema;
const has = (...required: string[]): Schema => ({ required });
const is = (value: NonNullable<Schema['const']>): Schema => ({ const: value });
const fields = (properties: NonNullable<Schema['properties']>): Schema => ({
  properties,
});
const forbids = (...keys: string[]): Schema =>
  fields(Object.fromEntries(keys.map((key) => [key, false])));
const attributeItems = (items: Schema): Schema =>
  fields({ attributes: { items } });
const timeRole = (role: string): Schema => ({
  ...has('timeRole'),
  ...fields({ timeRole: is(role) }),
});
const noTimeRole = forbids('timeRole');
const whenKind = (kind: string, then: Schema): Schema => ({
  if: fields({ kind: is(kind) }),
  then,
});

// JSON Schema can express some of FM's local cross-field checks. Keep only
// those declarative constraints here; references and other graph checks run
// in strictValidateDomainModel. The field types/defaults come from the AST.
const contractMetadata = () => {
  const metadata = z.registry<Schema>();
  metadata.add(JsonObjectSchema, { type: 'object' });
  metadata.add(DomainModelManifestSchema.shape.entryContextRefs, {
    uniqueItems: true,
  });
  metadata.add(NamedEntitySchema.shape.name, {
    ...NamedEntitySchema.shape.name.meta(),
    pattern: '\\S',
  });
  metadata.add(NamedEntitySchema.shape.label, {
    ...NamedEntitySchema.shape.label.meta(),
    pattern: '\\S',
  });
  metadata.add(EvidenceEntitySchema.shape.aliases, { uniqueItems: true });
  metadata.add(ContextEntitySchema.shape.rootRefs, { uniqueItems: true });
  metadata.add(EvidenceEntitySchema.shape.callbackRoleRefs, {
    uniqueItems: true,
  });
  metadata.add(EvidenceEntitySchema.shape.roleRefs, {
    uniqueItems: true,
    maxItems: 2,
    description: 'Contextual Party Roles named by the Contract.',
  });
  metadata.add(EvidenceEntitySchema.shape.attributes, {
    uniqueItems: true,
    allOf: TimeRoleSchema.options.map((role) => ({
      contains: timeRole(role),
      minContains: 0,
      maxContains: 1,
    })),
  });
  metadata.add(AttributeASTSchema, {
    not: has('derivedByRuleRef', 'source'),
    if: has('timeRole'),
    then: {
      ...has('valueType', 'required', 'keyData'),
      ...fields({
        valueType: is('timestamp'),
        required: is(true),
        keyData: is(true),
      }),
    },
  });
  metadata.add(EvidenceEntitySchema, {
    allOf: [
      {
        ...whenKind('contract', {
          ...has('roleRefs'),
          ...fields({ roleRefs: { minItems: 2 } }),
        }),
        else: has('responsibleRoleRef'),
      },
      ...Object.entries(EVIDENCE_TIME_ATTRIBUTES).map(([kind, names]) =>
        whenKind(kind, {
          ...has('attributes'),
          allOf: [
            attributeItems(
              Object.entries(names).reduceRight<Schema>(
                (otherwise, [role, name]) => ({
                  if: fields({ name: is(name) }),
                  then: timeRole(role),
                  else: otherwise,
                }),
                noTimeRole,
              ),
            ),
            ...Object.entries(names).map(([role, name]) =>
              fields({
                attributes: {
                  contains: {
                    ...has(
                      'name',
                      'timeRole',
                      'required',
                      'keyData',
                      'valueType',
                    ),
                    ...fields({
                      name: is(name),
                      timeRole: is(role),
                      required: is(true),
                      keyData: is(true),
                      valueType: is('timestamp'),
                    }),
                  },
                },
              }),
            ),
          ],
        }),
      ),
      {
        if: { anyOf: [has('entryPlacement'), has('subjectMatter')] },
        then: fields({ kind: { enum: ['rfp', 'proposal'] } }),
      },
      {
        if: { anyOf: [has('asyncAcceptance'), has('fulfillmentAction')] },
        then: fields({ kind: is('fulfillment_request') }),
      },
      {
        if: has('callbackRoleRefs'),
        then: fields({ kind: is('fulfillment_confirmation') }),
      },
    ],
  });
  metadata.add(RoleEntitySchema, {
    allOf: [
      {
        if: has('capabilities'),
        then: fields({ kind: { enum: ['domain', 'third_party'] } }),
      },
      attributeItems(noTimeRole),
    ],
  });
  metadata.add(ContextEntitySchema, {
    allOf: [
      attributeItems(noTimeRole),
      whenKind('contract', {
        ...has('rootRefs'),
        ...fields({ rootRefs: { minItems: 1, maxItems: 1 } }),
      }),
      whenKind('domain', {
        ...has('rootRefs'),
        ...fields({ rootRefs: { minItems: 1 } }),
      }),
    ],
  });
  metadata.add(ParticipantEntitySchema, {
    allOf: [attributeItems(noTimeRole)],
  });
  metadata.add(RelationshipASTSchema, {
    allOf: [
      whenKind('signs', fields({ flowKind: is('primary') })),
      whenKind(
        'plays_role',
        fields({
          sourceCardinality: false,
          targetCardinality: false,
          flowKind: is('primary'),
        }),
      ),
      {
        if: has('terminalRemedyKind'),
        then: {
          ...has('flowKind'),
          ...fields({ kind: is('references'), flowKind: is('escalation') }),
        },
      },
    ],
  });
  metadata.add(RuleASTSchema, {
    allOf: [
      {
        if: has('counterexamples'),
        then: fields({
          kind: { enum: Object.keys(RULE_REJECTION_CONTRACT) },
          counterexamples: {
            items: fields({ expect: forbids(...REJECTION_ASSERTION_PATHS) }),
          },
        }),
      },
      {
        if: fields({ kind: is('derivation') }),
        then: { ...has('target'), ...forbids('trigger') },
        else: {
          ...has('trigger'),
          ...fields({ target: false, resultType: is('bool') }),
        },
      },
      ...Object.entries(RULE_TRIGGER_EVENTS_BY_KIND).map(([kind, events]) =>
        whenKind(
          kind,
          fields({ trigger: fields({ event: { enum: events } }) }),
        ),
      ),
      {
        if: {
          anyOf: [
            fields({ kind: is('completion') }),
            fields({
              kind: is('breach'),
              trigger: fields({ event: is('on_emit') }),
            }),
          ],
        },
        then: fields({ trigger: has('requestRef') }),
        else: fields({ trigger: forbids('requestRef') }),
      },
    ],
  });
  metadata.add(JourneyPrerequisiteBindingSchema, {
    anyOf: [has('providerStoryId'), has('stepId'), has('instanceOverrides')],
  });
  metadata.add(DomainJourneyASTSchema.shape.tags, { uniqueItems: true });
  metadata.add(DomainStoryASTSchema, {
    ...whenKind('breach_branch', has('forkedFrom')),
    else: forbids('forkedFrom'),
  });
  metadata.add(DomainStoryASTSchema.shape.tags, { uniqueItems: true });
  metadata.add(DomainStoryASTSyntaxSchema.shape.assumptionRefs, {
    uniqueItems: true,
  });
  metadata.add(StoryFixtureASTSchema.shape.dependsOn, { uniqueItems: true });
  metadata.add(StoryStepASTSchema.shape.basedOn, { uniqueItems: true });
  metadata.add(ReadStoryStepSchema.shape.deniedActorRefs, {
    uniqueItems: true,
  });
  metadata.add(StoryExpectationSchema, {
    patternProperties: { '^\\$': {} },
    additionalProperties: false,
  });
  return metadata;
};

const model = DomainModelDocumentSyntaxSchema.shape;
const compiled = z.strictObject({
  model: model.manifest,
  entities: model.entities,
  relationships: model.relationships,
  rules: model.rules,
  stories: model.stories,
  journeys: model.journeys,
  readStories: model.readStories,
  domainStories: model.domainStories,
  assumptions: model.assumptions,
  disputes: model.disputes,
});

// Lineage is a separate wire format, not an AST node. Reuse AST primitives.
const attributePath = z
  .string()
  .regex(
    new RegExp(
      `${DOMAIN_ID_PATTERN.source.slice(0, -1)}#${ATTRIBUTE_NAME_PATTERN.source.slice(1)}`,
    ),
  );
const traceBase = {
  path: attributePath,
  entityRef: EntityIdSchema,
  attribute: AttributeNameSchema,
  valueType: z.string().min(1).optional(),
  keyData: z.boolean(),
};
const edgeBase = { source: attributePath, target: attributePath };
const attributeRefs = z.array(attributePath);
const traceability = z.strictObject({
  modelId: DomainIdSchema,
  nodes: z.array(
    z.discriminatedUnion('origin', [
      z.strictObject({ ...traceBase, origin: z.literal('asserted') }),
      z.strictObject({
        ...traceBase,
        origin: z.literal('derived'),
        derivedByRuleRef: DomainIdSchema,
      }),
    ]),
  ),
  edges: z.array(
    z.union([
      z.strictObject({ ...edgeBase, ruleRef: DomainIdSchema }),
      z.strictObject({
        ...edgeBase,
        sourceKind: z.literal('reference'),
      }),
    ]),
  ),
  constraints: z.array(
    z.strictObject({
      ruleRef: DomainIdSchema,
      kind: z.enum(Object.keys(RULE_TRIGGER_EVENTS_BY_KIND)),
      attributeRefs,
    }),
  ),
});

export function generateSchemaArtifacts(): Record<string, string> {
  const entries = [
    [
      'workspace-config',
      workspaceConfigSchema,
      'Evidence workspace configuration',
    ],
    ['model', DomainModelManifestSchema, '履约建模法模型清单'],
    ['entity', EntityASTSchema, 'Business model entity'],
    ['relationship', RelationshipASTSchema, '履约建模法关系'],
    ['rule', RuleASTSchema, '履约建模法规则'],
    ['story', DomainStoryASTSchema, 'Domain Story'],
    ['assumption', AssumptionSchema, 'Story assumption'],
    ['dispute-playback', DisputePlaybackSchema, 'Dispute playback'],
    ['read-story', ReadStorySchema, 'Read Story'],
    ['domain-story', AggregateStorySchema, 'Domain aggregate lifecycle'],
    ['journey', DomainJourneyASTSchema, 'Domain Journey'],
    ['compiled-model', compiled, '履约建模法编译文档'],
    ['traceability', traceability, '履约建模法字段追溯报告'],
  ] as const;
  const roots = z.registry<{ id: string }>();
  const metadata = contractMetadata();
  metadata.add(attributeRefs, { uniqueItems: true });
  for (const [name, schema, title] of entries) {
    roots.add(schema, { id: filenameOf(name) });
    metadata.add(schema, {
      ...metadata.get(schema),
      title,
      $comment: 'Generated by pnpm schemas:generate. Do not edit by hand.',
    });
  }
  const { schemas } = z.toJSONSchema(roots, {
    metadata,
    target: 'draft-2020-12',
    // Source documents are inputs: defaults must not make fields required.
    io: 'input',
    uri: (filename) => `${schemaBase}${filename}`,
    override: ({ zodSchema, jsonSchema }) => {
      const { description } = z.globalRegistry.get(zodSchema) ?? {};
      if (description !== undefined) jsonSchema.description ??= description;
    },
  });
  return Object.fromEntries(
    entries.map(([name]) => [
      filenameOf(name),
      `${JSON.stringify(schemas[filenameOf(name)], null, 2)}\n`,
    ]),
  );
}
