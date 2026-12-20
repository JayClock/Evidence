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
  readCompiledAcceptancePlan,
  validateAcceptancePlan,
  type CompiledAcceptancePlan,
} from './acceptancePlan.js';
export { openApiResponseDigests } from './openApiResponses.js';
export * from './verificationPlan.js';
export * from './validationReport.js';
export {
  acceptanceCapabilities,
  acceptanceOccurrenceSchema,
  acceptancePlanKind,
  acceptancePlanSchemaId,
  acceptancePlanVersion,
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
  readVersionedContract,
} from '@evidence/schema';
export {
  generateImplementationSliceSchema,
  implementationOccurrenceKey,
  implementationDerivedPrefixSchema,
  implementationOccurrenceSchema,
  implementationPrefixCheckSchema,
  implementationPrefixObligations,
  implementationSemanticDigest,
  implementationSliceKey,
  implementationSliceKeySchema,
  implementationSliceSchema,
  implementationSourceLocationSchema,
  implementationSeedSchema,
  validateImplementationSlice,
  type ImplementationCase,
  type ImplementationOccurrence,
  type ImplementationOperation,
  type ImplementationSeed,
  type ImplementationSlice,
} from './implementationSliceSchema.js';
export {
  implementationBatches,
  type ImplementationBatch,
} from './implementationDependencies.js';
export {
  buildImplementationContext,
  readImplementationContext,
  type ImplementationContext,
  type ImplementationContextInput,
  type ImplementationContextMatch,
  type ImplementationTarget,
} from './implementationSlices.js';
