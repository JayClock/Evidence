export {
  compactCanonicalJson,
  prettyCanonicalJson,
} from './ast/canonicalJson.js';

export {
  JsonPatchItemSchema,
  JsonPatchSchema,
  ModelPatchRequestSchema,
  type JsonPatchOperation,
} from './ast/jsonPatch.js';

export {
  ATTRIBUTE_NAME_PATTERN,
  CEL_VARIABLE_PATTERN,
  DOMAIN_ID_PATTERN,
  MODEL_VERSION_PATTERN,
  AttributeNameSchema,
  CelVariableNameSchema,
  DomainIdSchema,
  ModelVersionSchema,
  isAttributeName,
  isCelVariableName,
  isDomainId,
  isModelVersion,
} from './ast/id.js';

export {
  VALUE_TYPES,
  BindingCardinalitySchema,
  ValueTypeSchema,
  isBindingCardinality,
  isValueType,
  type BindingCardinality,
  type ValueType,
} from './ast/values.js';
export { HTTP_VALUE_SCHEMAS } from './ast/httpValues.js';

export {
  CLAUSE_CATEGORIES,
  CLAUSE_CATEGORY_DEFINITIONS,
  CLAUSE_CATEGORY_ENGLISH_LABELS,
  CLAUSE_CATEGORY_HINTS,
  CLAUSE_CATEGORY_LABELS,
  CLAUSE_DESTINATIONS,
  CLAUSE_DESTINATION_DEFINITIONS,
  CLAUSE_DESTINATION_LABELS,
  CLAUSE_DESTINATION_OF,
  countClausesByCategory,
  isClauseCategory,
  isClauseDestination,
  type ClauseAnnotation,
  type ClauseCategory,
  type ClauseCategoryDefinition,
  type ClauseDestination,
} from './ast/clause.js';

export {
  CONTEXT_KINDS,
  CONTEXT_KIND_DEFINITIONS,
  CONTEXT_KIND_LABELS,
  ContextKindSchema,
  ENTITY_CATEGORIES,
  ENTITY_CATEGORY_DEFINITIONS,
  ENTITY_CATEGORY_LABELS,
  EntityASTSchema,
  EntityCategorySchema,
  EntityIdSchema,
  EntityKeySchema,
  EntityCreationSchema,
  type EntityCreation,
  type EntityId,
  type EntityKey,
  EVIDENCE_KINDS,
  EVIDENCE_KIND_DEFINITIONS,
  EVIDENCE_KIND_LABELS,
  EVIDENCE_TIME_ATTRIBUTES,
  EvidenceEntitySchema,
  FulfillmentActionSchema,
  EvidenceKindSchema,
  EvidenceStageSchema,
  TimeRoleSchema,
  canonicalTimeAttributeName,
  canonicalTimeRoleForName,
  evidenceStageOf,
  evidenceTimeRolesOf,
  timeAttributeOf,
  PARTICIPANT_KINDS,
  PARTICIPANT_KIND_DEFINITIONS,
  PARTICIPANT_KIND_LABELS,
  ParticipantEntitySchema,
  ParticipantLifecycleSchema,
  type ParticipantLifecycle,
  ParticipantKindSchema,
  ROLE_KINDS,
  ROLE_KIND_DEFINITIONS,
  ROLE_KIND_LABELS,
  RoleEntitySchema,
  RoleKindSchema,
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
  type AttributeAST,
  AttributeASTSchema,
  AttributeSourceSchema,
  type AttributeSource,
  type ContextEntityAST,
  ContextEntitySchema,
  type ContextKind,
  type EntityAST,
  type EntityCategory,
  type EntitySignature,
  type EvidenceEntityAST,
  type EvidenceKind,
  type EvidenceStage,
  type TimeRole,
  type ParticipantEntityAST,
  type ParticipantKind,
  type RoleEntityAST,
  type RoleKind,
} from './ast/entity.js';

export {
  LIFECYCLE_STAGES,
  LIFECYCLE_STAGE_CAPTIONS,
  LIFECYCLE_STAGE_DEFINITIONS,
  LIFECYCLE_STAGE_ENGLISH_LABELS,
  LIFECYCLE_STAGE_LABELS,
  LIFECYCLE_STAGE_ORDER,
  furthestLifecycleStage,
  isLifecycleStage,
  lifecycleStageOf,
  lifecycleStageOfContext,
  lifecycleStageRank,
  type LifecycleStage,
  type LifecycleStageDefinition,
} from './ast/lifecycle.js';

export {
  KEY_DATA_SOURCE_DEFINITIONS,
  KEY_DATA_SOURCE_KINDS,
  KEY_DATA_SOURCE_LABELS,
  RESOLVED_KEY_DATA_SOURCES,
  classifyKeyDataSource,
  isKeyDataDecisionOwed,
  isKeyDataResolved,
  isKeyDataSourceKind,
  type KeyDataSourceDefinition,
  type KeyDataSourceKind,
} from './ast/keyData.js';

export {
  CardinalityASTSchema,
  TERMINAL_REMEDY_DEFINITIONS,
  TERMINAL_REMEDY_LABELS,
  TERMINAL_REMEDY_KINDS,
  TerminalRemedyKindSchema,
  type TerminalRemedyKind,
  RelationshipASTSchema,
  RELATIONSHIP_FLOW_DEFINITIONS,
  RELATIONSHIP_FLOW_KINDS,
  RELATIONSHIP_FLOW_LABELS,
  RelationshipFlowKindSchema,
  type RelationshipFlowKind,
  RelationshipKindSchema,
  RELATIONSHIP_KINDS,
  RELATIONSHIP_KIND_DEFINITIONS,
  RELATIONSHIP_KIND_LABELS,
  isCardinality,
  isRelationshipKind,
  type CardinalityAST,
  type RelationshipAST,
  type RelationshipKind,
} from './ast/relationship.js';

export {
  validateAttributeSource,
  type AttributeSourceIssue,
} from './ast/semantics/attributeSourceSemantics.js';
export {
  isCreatableDomainParticipant,
  isDomainParticipant,
} from './ast/semantics/domainParticipant.js';
export {
  entityPlacementIssues,
  isAllowedRoleContext,
  isAllowedParentContext,
  type EntityPlacementIssue,
} from './ast/semantics/entitySemantics.js';
export {
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  referenceConstraintIssues,
} from './ast/semantics/relationshipSemantics.js';

export {
  BOOLEAN_RULE_KINDS,
  RuleASTSchema,
  RuleBindingSchema,
  RuleKindSchema,
  RuleTargetSchema,
  RULE_KINDS,
  RULE_KIND_DEFINITIONS,
  RULE_KIND_LABELS,
  isBooleanRuleKind,
  isDerivationRule,
  isRuleBinding,
  isRuleKind,
  ruleTargetsAttribute,
  type RuleAST,
  type RuleBinding,
  type RuleKind,
  type RuleKindDefinition,
  type RuleTarget,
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
  DomainModelManifestSchema,
  EMPTY_MODEL_MANIFEST,
  FM_RULE_LANGUAGE,
  FM_SCHEMA_VERSION,
  createEmptyDomainModel,
  isDomainModelDocumentShape,
  isDomainModelManifest,
  type DomainModelDocument,
  type DomainModelManifest,
} from './ast/document.js';

export {
  INGESTION_SOURCE_KINDS,
  INGESTION_SOURCE_KIND_DEFINITIONS,
  INGESTION_SOURCE_KIND_LABELS,
  IngestionSourceKindSchema,
  ProvenanceSnippetSchema,
  ContractSourceDocumentSchema,
  type ContractSourceDocument,
  isIngestionSourceKind,
  type IngestionSourceKind,
  type ProvenanceSnippet,
} from './ast/provenance.js';

export {
  EVIDENCE_KIND_ALIASES,
  createEmptyIngestionDraft,
  draftEvidenceIsMoment,
  isIngestionDraftShape,
  normalizeDraftEvidenceKind,
  type DraftAttribute,
  type DraftBreachCompensation,
  type DraftContext,
  type DraftEvidence,
  type DraftFulfillmentPair,
  type DraftParticipant,
  type DraftRelationship,
  type DraftRole,
  type DraftThing,
  type IngestionDraft,
} from './ingestion/draft.js';

export {
  DomainModelValidationError,
  createIssue,
  dedupeIssues,
  formatIssue,
  issueKey,
  type ValidationCode,
  type ValidationIssue,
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
  type OwnedStoryFixture,
  type OwnedStoryStep,
} from './ast/storyLineage.js';
export {
  isStoryWorkObject,
  listStoryWorkObjects,
  type StoryWorkObjectEntity,
  type StoryWorkObjectKind,
} from './ast/semantics/storyWorkObject.js';

export { domainHierarchy } from './ast/domainHierarchy.js';
