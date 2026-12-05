export { isJsonValue } from './ast/json.js';
export * from './ast/capability.js';
export {
  compactCanonicalJson,
  prettyCanonicalJson,
} from './ast/canonicalJson.js';

export {
  JsonPatchSchema,
  ModelPatchRequestSchema,
  type JsonPatchOperation,
} from './ast/jsonPatch.js';

export {
  AttributeNameSchema,
  ATTRIBUTE_NAME_PATTERN,
  CEL_VARIABLE_PATTERN,
  DOMAIN_ID_PATTERN,
  MODEL_VERSION_PATTERN,
  DomainIdSchema,
  isAttributeName,
  isCelVariableName,
  isDomainId,
  isModelVersion,
} from './ast/id.js';

export { VALUE_TYPES, isValueType, type ValueType } from './ast/values.js';
export { HTTP_VALUE_SCHEMAS } from './ast/httpValues.js';

export type { ClauseAnnotation, ClauseCategory } from './ast/clause.js';

export {
  CONTEXT_KINDS,
  CONTEXT_KIND_LABELS,
  ENTITY_CATEGORIES,
  AttributeASTSchema,
  EntityASTSchema,
  EntityIdSchema,
  EntityKeySchema,
  EntityCreationSchema,
  type EntityCreation,
  type EntityId,
  type EntityKey,
  EVIDENCE_KINDS,
  EVIDENCE_KIND_LABELS,
  EVIDENCE_TIME_ATTRIBUTES,
  FulfillmentActionSchema,
  canonicalTimeAttributeName,
  canonicalTimeRoleForName,
  evidenceStageOf,
  evidenceTimeRolesOf,
  timeAttributeOf,
  PARTICIPANT_KINDS,
  PARTICIPANT_KIND_LABELS,
  ParticipantEntitySchema,
  ROLE_KINDS,
  ROLE_KIND_LABELS,
  entityKindLabel,
  entitySignature,
  findAttribute,
  isAttributeSourceReference,
  isContextEntity,
  isContractContext,
  isContractEntity,
  isEvidenceEntity,
  isEvidenceMoment,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isParticipantEntity,
  isPartyRole,
  isRoleEntity,
  isCapabilityRole,
  type AttributeAST,
  type AttributeSource,
  type ContextEntityAST,
  type ContextKind,
  type EntityAST,
  type EntityCategory,
  type EvidenceEntityAST,
  type EvidenceKind,
  type EvidenceStage,
  type TimeRole,
  type ParticipantEntityAST,
  type RoleEntityAST,
} from './ast/entity.js';

export {
  LIFECYCLE_STAGES,
  isLifecycleStage,
  lifecycleStageOf,
  lifecycleStageOfContext,
  lifecycleStageRank,
  furthestLifecycleStage,
  type LifecycleStage,
} from './ast/lifecycle.js';

export {
  KEY_DATA_SOURCE_LABELS,
  classifyKeyDataSource,
  isKeyDataDecisionOwed,
  type KeyDataSourceKind,
} from './ast/keyData.js';

export {
  CardinalityASTSchema,
  TERMINAL_REMEDY_LABELS,
  type TerminalRemedyKind,
  RelationshipASTSchema,
  RELATIONSHIP_FLOW_LABELS,
  RelationshipFlowKindSchema,
  type RelationshipFlowKind,
  type CardinalityAST,
  type RelationshipAST,
} from './ast/relationship.js';

export { ruleTriggerIssues } from './ast/semantics/ruleTrigger.js';
export { validateAttributeSource } from './ast/semantics/attributeSourceSemantics.js';
export {
  isCreatableDomainParticipant,
  isDomainParticipant,
} from './ast/semantics/domainParticipant.js';
export {
  entityPlacementIssues,
  isAllowedRoleContext,
  type EntityPlacementIssue,
} from './ast/semantics/entitySemantics.js';
export {
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  referenceConstraintIssues,
  signingContextsOf,
} from './ast/semantics/relationshipSemantics.js';

export {
  BOOLEAN_RULE_KINDS,
  RuleASTSchema,
  RULE_TRIGGER_EVENT_DEFINITIONS,
  RULE_TRIGGER_EVENTS,
  RuleTriggerSchema,
  RuleTriggerEventSchema,
  type RuleTriggerEvent,
  type RuleTrigger,
  RULE_KINDS,
  RULE_KIND_LABELS,
  isBooleanRuleKind,
  decisionRequestRef,
  isDerivationRule,
  isRuleBinding,
  isRuleKind,
  ruleTargetsAttribute,
  type RuleAST,
  type RuleBinding,
} from './ast/rule.js';

export {
  FulfillmentPairIntentSchema,
  RoleifyConfirmationIntentSchema,
  type FulfillmentPairIntent,
  type RoleifyConfirmationIntent,
} from './tools/operatorInputs.js';
export * from './tools/evidenceGrowthInputs.js';

export {
  DomainModelDocumentSchema,
  DomainModelDocumentSyntaxSchema,
  FM_SCHEMA_VERSION,
  createEmptyDomainModel,
  isDomainModelDocumentShape,
  isDomainModelManifest,
  type DomainModelDocument,
  type DomainModelManifest,
} from './ast/document.js';

export type {
  IngestionSourceKind,
  ProvenanceSnippet,
} from './ast/provenance.js';

export {
  createEmptyIngestionDraft,
  draftEvidenceIsMoment,
  isIngestionDraftShape,
  normalizeDraftEvidenceKind,
  type DraftAttribute,
  type DraftContext,
  type DraftEvidence,
  type DraftFulfillmentPair,
  type DraftParticipant,
  type DraftRole,
  type DraftThing,
  type IngestionDraft,
} from './ingestion/draft.js';

export {
  DomainModelValidationError,
  type ValidationCode,
  type ValidationResult,
} from './validation/errors.js';

export {
  assertValidDomainModel,
  strictValidateDomainModel,
} from './validation/strictValidate.js';

export { vocabularyIds, vocabularyLabels } from './vocabulary.js';

export * from './ast/story.js';
export {
  storyLineageFixtures,
  storyLineageSteps,
  canonicalStepRef,
} from './ast/storyLineage.js';
export {
  isStoryWorkObject,
  listStoryWorkObjects,
  type StoryWorkObjectEntity,
  type StoryWorkObjectKind,
} from './ast/semantics/storyWorkObject.js';

export { domainHierarchy } from './ast/domainHierarchy.js';
