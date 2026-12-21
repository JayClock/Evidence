/** Browser-safe acceptance compilation: no I/O, HTTP runner or native diff. */
export {
  negativeDefensesOf,
  acceptanceReviewOf,
  routeNegativeCasesOf,
  byNegativeStatus,
  groupRouteNegativeCases,
  type RouteNegativeCase,
} from './negativeDefenses.js';
export {
  evaluateStoryReadiness,
  projectAcceptanceTests,
} from './projectSuite.js';
export {
  categoryOfReadinessGap,
  toFlowPrefixProgress,
} from './storyReadiness.js';
export type {
  StoryGapCategory,
  StoryReadinessReport,
  StoryReadinessGap,
  StoryReadinessGapKind,
  StoryStepReadiness,
  StepAcceptanceStatus,
} from './storyReadiness.js';
export { projectCompiledExample } from './compiledExamples.js';
export {
  AcceptancePlanError,
  acceptanceObligationId,
  acceptanceObligationOccurrence,
  acceptanceObligationPrefix,
  acceptanceOccurrenceOf,
  acceptancePlanDigest,
  buildAcceptancePlan,
  compileAcceptancePlan,
  consumeAcceptancePlan,
  suiteAcceptanceObligations,
  type AcceptanceExecutionObligation,
  readCompiledAcceptancePlan,
  validateAcceptancePlan,
  type CompiledAcceptancePlan,
} from './acceptancePlan.js';
export { openApiResponseDigests } from './openApiResponses.js';
export * from './verificationPlan.js';
export * from './defaultProducts.js';
export {
  checkExtensionCapabilities,
  createExtensionRegistry,
  createExtensionStage,
  ExtensionCapabilityError,
  extensionInputIdentitySchema,
  extensionProvenanceSchema,
  extensionDescriptorSchema,
  freezeCoverage,
  generateExtensionDescriptorSchema,
  type CoverageRequirement,
  type CoverageResult,
  type ExtensionAuthorization,
  type ExtensionConformance,
  type ExtensionDescriptor,
  type ExtensionEnvironment,
  type ExtensionInputIdentity,
  type ExtensionKind,
  type ExtensionProjection,
  type ExtensionProvenance,
  type ExtensionRegistry,
  type ExtensionRunContext,
  type ExtensionRunOptions,
  type ExtensionStage,
  type ExtensionValidationOptions,
  type ExtensionValidationRun,
  type Projector,
  type Validator,
} from './extensionRegistry.js';
export * from './validationReport.js';
export {
  acceptanceCapabilities,
  acceptanceOccurrenceSchema,
  acceptancePlanKind,
  acceptancePlanSchemaId,
  acceptancePlanSchema,
  generateAcceptancePlanSchema,
  type AcceptanceObligation,
  type AcceptanceOccurrence,
  type AcceptancePlan,
  type AcceptancePlanFlow,
  type AcceptancePlanStep,
  type AcceptancePlanSource,
  type AcceptanceSnapshot,
} from './acceptancePlanSchema.js';
export {
  suiteProjectionSchema,
  suiteStepSchema,
  validateSuiteReferences,
} from './suiteProtocol.js';
export { domainSeedResourceId, expandPath } from './pathValues.js';
export { acceptanceTiers, negativeDerivationRules } from './types.js';
export type {
  AcceptanceTier,
  DerivedRule,
  SuiteProjection,
  SuiteFlow,
  SuiteStep,
  SuiteStage,
  AsyncPollSpec,
  AsyncPollResult,
  HypermediaRequirements,
  StepNavigation,
  AcceptanceProjection,
  NetworkCoverage,
  AcceptanceFlow,
  DerivedFlowMeta,
  RuleCounterexampleMeta,
  AcceptanceStep,
  AcceptanceStepOrigin,
  DomainSeed,
} from './types.js';
export {
  contractDigestSchema,
  generateContractSchema,
  readContract,
} from '@evidence/schema';
export {
  implementationOccurrenceKey,
  implementationOccurrenceSchema,
  implementationSliceKeySchema,
  implementationSourceLocationSchema,
  type ImplementationOccurrence,
} from './implementationIdentity.js';
export {
  generateImplementationSliceSchema,
  implementationDerivedPrefixSchema,
  implementationPrefixCheckSchema,
  implementationPrefixObligations,
  implementationSemanticDigest,
  implementationSliceKey,
  implementationSliceSchema,
  implementationNavigationSchema,
  implementationSeedSchema,
  validateImplementationSlice,
  type ImplementationCase,
  type ImplementationOperation,
  type ImplementationSeed,
  type ImplementationSlice,
} from './implementationSliceSchema.js';
export {
  implementationBatches,
  reverseImplementationClosure,
  type ImplementationBatch,
} from './implementationDependencies.js';
export {
  implementationDetailOccurrences,
  implementationDomainReads,
  implementationForbiddenFields,
  implementationNegativeSource,
  implementationRuleRefs,
  implementationSeedOf,
  indexImplementationDetails,
  visitImplementationInputs,
} from './implementationRelationships.js';
export {
  buildImplementationContext,
  readImplementationContext,
  type ImplementationContext,
  type ImplementationContextInput,
  type ImplementationContextMatch,
  type ImplementationTarget,
} from './implementationSlices.js';
export {
  implementationView,
  type ImplementationContextView,
} from './implementationViews.js';

export {
  deliveryCaseSource,
  deliveryCompilationGap,
  deliveryNegativeStoryCall,
  deliveryOccurrenceExample,
  deliveryStoryNegativeCases,
  indexDeliveryOccurrences,
  resolveDeliveryOccurrence,
  sameDeliveryOperation,
  type DeliveryAcceptanceFlow,
  type DeliveryOccurrenceGap,
  type DeliveryOccurrenceIndex,
  type DeliveryOccurrenceTarget,
  type DeliveryStoryCall,
  type DomainAcceptanceStep,
} from './deliveryOccurrences.js';

export * from './interactionSpec.js';
export * from './interactionAcceptancePlan.js';
export * from './implementationPlan.js';
export {
  interactionId,
  implementationTaskId,
  clientObligationId,
  type InteractionRef,
  type InteractionSourceSummary,
} from './interactionContract.js';
