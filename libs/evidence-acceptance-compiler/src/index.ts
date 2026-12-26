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
export { AcceptancePlanError } from './acceptancePlanError.js';
export {
  acceptanceObligationId,
  acceptanceObligationOccurrence,
  acceptanceObligationPrefix,
  acceptanceOccurrenceOf,
  acceptanceExecutionDigest,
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
