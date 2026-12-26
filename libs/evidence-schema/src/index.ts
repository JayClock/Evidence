// L0 Primitives
export { digestBytes, digestCanonicalJson } from './primitives/digest.js';
export { compareText, groupDefinedBy } from './primitives/vocabulary.js';
export {
  AttributeNameSchema,
  ATTRIBUTE_NAME_PATTERN,
  CEL_VARIABLE_PATTERN,
  DOMAIN_ID_PATTERN,
  DomainIdSchema,
  slugifyIdentifier,
  deriveModelId,
  uniqueId,
  isAttributeName,
  isCelVariableName,
  isDomainId,
} from './primitives/identifiers.js';
export {
  VALUE_TYPE_NAMES,
  isValueType,
  type ValueType,
} from './primitives/valueTypes.js';
export { HTTP_VALUE_SCHEMAS } from './primitives/httpValueSchemas.js';
export {
  isCelDurationText,
  isExactIntegerValue,
} from './primitives/celScalarValues.js';
export {
  contractDigestSchema,
  contractSourceSchema,
  createContractSourceSchema,
  freezeContractData,
  generateContractSchema,
  readContract,
  requireContractJson,
  contractSchemaArtifacts,
  type ContractSource,
  type ContractSnapshot,
} from './contracts/contractJson.js';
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
  writeCanonicalJson,
} from './primitives/canonicalJson.js';
export {
  JsonPatchSchema,
  escapeJsonPointerSegment,
  unescapeJsonPointerSegment,
  encodeUriJsonPointerSegment,
  decodeUriJsonPointerSegment,
  type JsonPatchOperation,
} from './primitives/jsonPatch.js';

export {
  FlowRenameCommitSchema,
  FlowRenameRequestSchema,
  type FlowRenameCommit,
  type FlowRenameRequest,
} from './contracts/flowRename.js';

// L1 Model AST
export * from './model/readStory.js';
export {
  AggregateStorySchema,
  DomainStoryStepSchema,
  DomainOperationSchema,
  type AggregateStory,
  type DomainStoryStep,
  type DomainOperation,
} from './model/domainStory.js';
export {
  DomainModelDocumentSyntaxSchema,
  DomainModelManifestSchema,
  createEmptyDomainModel,
  isDomainModelDocumentShape,
  isDomainModelManifest,
  type DomainModelDocument,
  type DomainModelManifest,
} from './model/document.js';
export {
  CONTEXT_KINDS,
  AttributeASTSchema,
  AttributeSourceSchema,
  ContextKindSchema,
  EvidenceKindSchema,
  ParticipantKindSchema,
  RoleKindSchema,
  ENTITY_ID_PATTERN,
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
  isPreContractContext,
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
  RULE_REJECTION_CONTRACT,
  ruleRejectionContract,
  type GuardRuleKind,
  type RuleKind,
  type RuleRejectionContract,
  RuleASTSchema,
  type RuleCounterexample,
  RuleASTSyntaxSchema,
  RuleBindingSchema,
  RuleCommonFieldsSchema,
  RuleTargetSchema,
  RuleTriggerSchema,
  type RuleTrigger,
  isBooleanRuleKind,
  decisionRequestRef,
  sameBreachDecision,
  isRuleClockBinding,
  isDerivationRule,
  isRuleBinding,
  isRuleKind,
  ruleTargetsAttribute,
  type RuleAST,
  type RuleBinding,
} from './model/rule.js';
export * from './model/story.js';
export * from './model/storyReview.js';
export * from './model/journey.js';
export * from './model/capability.js';

// L2 Domain Queries
export { createReadStoryResolver } from './queries/readStorySources.js';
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
export {
  domainHierarchy,
  indexAggregateOwnerParties,
  indexDomainHierarchies,
  aggregatePaths,
  rootedAggregatePaths,
  rootedAggregateRefs,
  type DomainHierarchy,
} from './queries/domainHierarchy.js';
export { isDomainParticipant } from './queries/domainParticipant.js';
export {
  channelEntryHost,
  channelParticipantReferences,
  channelSubjectInputs,
  type ChannelSubjectInput,
  isChannelEvidence,
  isNegotiationReference,
} from './queries/channelNegotiation.js';
export {
  buildStoryDependencyGraph,
  deriveStoryStepInputs,
  storyStepObservations,
  storyCapabilitySource,
  copyObservedCapabilityAliases,
  validateStoryStepValues,
  isStoryValueOfType,
  type StoryStepInput,
  type StoryStepObservation,
  type StoryStepValueIssue,
  storyLineage,
  storyLineageFixtures,
  type StoryFactOrigin,
  type StoryCallFrame,
  storyLineageSteps,
  storyRehearsalValues,
  canonicalStepRef,
} from './queries/storyLineage.js';
export {
  isStoryEvidenceSlot,
  isStoryWorkObject,
  listStoryWorkObjects,
  type StoryWorkObjectEntity,
  type StoryWorkObjectKind,
} from './queries/storyWorkObject.js';

export {
  resolveJourneyLineage,
  JourneyLineageError,
} from './queries/journeyLineage.js';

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
export {
  contractSourceIssue,
  validateAttributeSource,
} from './validation/validateAttributeSource.js';
export {
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  isAllowedSignsEndpoints,
  referenceConstraintIssues,
  signingContextsOf,
} from './validation/validateRelationship.js';
export { ruleTriggerIssues } from './validation/validateRuleTrigger.js';

// L4 External Contracts
export {
  RoleifyConfirmationIntentSchema,
  type RoleifyConfirmationIntent,
} from './contracts/operatorToolInputs.js';
export * from './contracts/workspacePolicy.js';
export * from './contracts/implementationQuery.js';
export * from './protocol/problem.js';
export {
  ToolFailureSchema,
  type ToolFailure,
  type ToolFailureTarget,
} from './protocol/toolRecovery.js';
export { deliveryAssetPathSchema } from './contracts/deliveryAssetPath.js';
