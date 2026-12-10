// L0 Primitives
export { digestBytes } from './primitives/digest.js';
export { compareText, groupDefinedBy } from './primitives/vocabulary.js';
export {
  AttributeNameSchema,
  ATTRIBUTE_NAME_PATTERN,
  CEL_VARIABLE_PATTERN,
  DOMAIN_ID_PATTERN,
  MODEL_VERSION_PATTERN,
  DomainIdSchema,
  ModelVersionSchema,
  slugifyIdentifier,
  deriveModelId,
  uniqueId,
  isAttributeName,
  isCelVariableName,
  isDomainId,
  isModelVersion,
} from './primitives/identifiers.js';
export {
  VALUE_TYPE_NAMES,
  isValueType,
  type ValueType,
} from './primitives/valueTypes.js';
export { HTTP_VALUE_SCHEMAS } from './primitives/httpValueSchemas.js';
export {
  equalJsonData,
  isJsonValue,
  isRecord,
  isTimestampText,
  TimestampSchema,
} from './primitives/json.js';
export {
  compactCanonicalJson,
  prettyCanonicalJson,
} from './primitives/canonicalJson.js';
export {
  JsonPatchSchema,
  escapeJsonPointerSegment,
  unescapeJsonPointerSegment,
  encodeUriJsonPointerSegment,
  decodeUriJsonPointerSegment,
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
  AttributeASTSchema,
  EntityASTSchema,
  EntityIdSchema,
  EntityKeySchema,
  EntityCreationSchema,
  EvidenceStageSchema,
  FulfillmentActionSchema,
  NamedEntitySchema,
  type EntityCreation,
  type EntityId,
  type EntityKey,
  EVIDENCE_KINDS,
  EVIDENCE_KIND_LABELS,
  EVIDENCE_TIME_ATTRIBUTES,
  canonicalTimeAttributeName,
  canonicalTimeRoleForName,
  evidenceTimeRolesOf,
  timeAttributeOf,
  PARTICIPANT_KINDS,
  ParticipantEntitySchema,
  ROLE_KINDS,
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
  ownerContextOf,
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
  RelationshipKindSchema,
  TerminalRemedyKindSchema,
  RELATIONSHIP_FLOW_LABELS,
  RelationshipFlowKindSchema,
  type RelationshipFlowKind,
  type CardinalityAST,
  type RelationshipAST,
} from './model/relationship.js';
export {
  BOOLEAN_RULE_KINDS,
  RuleASTSchema,
  type RuleCounterexample,
  RuleASTSyntaxSchema,
  type RuleTrigger,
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
export {
  ProvenanceSnippetSchema,
  type IngestionSourceKind,
  type ProvenanceSnippet,
} from './model/provenance.js';

// L2 Domain Queries
export {
  LIFECYCLE_STAGES,
  evidenceStageOf,
  lifecycleStageOf,
} from './queries/lifecycle.js';
export {
  KEY_DATA_SOURCE_LABELS,
  classifyKeyDataSource,
  isKeyDataDecisionOwed,
  type KeyDataSourceKind,
} from './queries/keyDataSource.js';
export { domainHierarchy } from './queries/domainHierarchy.js';
export { isDomainParticipant } from './queries/domainParticipant.js';
export {
  channelEntryHost,
  channelParticipantReferences,
  channelSigningBases,
  channelSubjectInputs,
  type ChannelSubjectInput,
  isChannelEvidence,
  isNegotiationReference,
} from './queries/channelNegotiation.js';
export {
  buildStoryDependencyGraph,
  storyLineage,
  storyLineageFixtures,
  type StoryFactOrigin,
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
  RoleifyConfirmationIntentSchema,
  type RoleifyConfirmationIntent,
} from './contracts/operatorToolInputs.js';
export * from './contracts/evidenceGrowthToolInputs.js';
export * from './contracts/workspacePolicy.js';
