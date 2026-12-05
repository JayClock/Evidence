// L0 Primitives
export { vocabularyIds, vocabularyLabels } from './primitives/vocabulary.js';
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
} from './primitives/identifiers.js';
export {
  VALUE_TYPES,
  isValueType,
  type ValueType,
} from './primitives/valueTypes.js';
export { HTTP_VALUE_SCHEMAS } from './primitives/httpValueSchemas.js';
export {
  isJsonValue,
  isTimestampText,
  jsonValuesEqual,
  normalizeJsonValue,
} from './primitives/json.js';
export {
  compactCanonicalJson,
  prettyCanonicalJson,
} from './primitives/canonicalJson.js';
export {
  JsonPatchSchema,
  ModelPatchRequestSchema,
  type JsonPatchOperation,
} from './primitives/jsonPatch.js';

// L1 Model AST
export {
  DomainModelDocumentSyntaxSchema,
  FM_SCHEMA_VERSION,
  createEmptyDomainModel,
  isDomainModelDocumentShape,
  isDomainModelManifest,
  type DomainModelDocument,
  type DomainModelManifest,
} from './model/document.js';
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
} from './model/entity.js';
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
} from './model/relationship.js';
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
} from './model/rule.js';
export * from './model/story.js';
export * from './model/capability.js';
export type { ClauseAnnotation, ClauseCategory } from './model/clause.js';
export type {
  IngestionSourceKind,
  ProvenanceSnippet,
} from './model/provenance.js';

// L2 Domain Queries
export {
  LIFECYCLE_STAGES,
  evidenceStageOf,
  isLifecycleStage,
  lifecycleStageOf,
  lifecycleStageOfContext,
  lifecycleStageRank,
  furthestLifecycleStage,
  type LifecycleStage,
} from './queries/lifecycle.js';
export {
  KEY_DATA_SOURCE_LABELS,
  classifyKeyDataSource,
  isKeyDataDecisionOwed,
  type KeyDataSourceKind,
} from './queries/keyDataSource.js';
export { domainHierarchy } from './queries/domainHierarchy.js';
export {
  isCreatableDomainParticipant,
  isDomainParticipant,
} from './queries/domainParticipant.js';
export {
  storyLineageFixtures,
  storyLineageSteps,
  canonicalStepRef,
} from './queries/storyLineage.js';
export {
  isStoryWorkObject,
  listStoryWorkObjects,
  type StoryWorkObjectEntity,
  type StoryWorkObjectKind,
} from './queries/storyWorkObject.js';

// L3 Static Validation
export {
  DomainModelDocumentSchema,
  assertValidDomainModel,
  strictValidateDomainModel,
} from './validation/strictValidate.js';
export {
  DomainModelValidationError,
  type ValidationCode,
  type ValidationResult,
} from './validation/errors.js';
export {
  entityPlacementIssues,
  isAllowedRoleContext,
  type EntityPlacementIssue,
} from './validation/validateEntity.js';
export { validateAttributeSource } from './validation/validateAttributeSource.js';
export {
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  referenceConstraintIssues,
  signingContextsOf,
} from './validation/validateRelationship.js';
export { ruleTriggerIssues } from './validation/validateRuleTrigger.js';

// L4 External Contracts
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
} from './contracts/ingestionDraft.js';
export {
  FulfillmentPairIntentSchema,
  RoleifyConfirmationIntentSchema,
  type FulfillmentPairIntent,
  type RoleifyConfirmationIntent,
} from './contracts/operatorToolInputs.js';
export * from './contracts/evidenceGrowthToolInputs.js';
