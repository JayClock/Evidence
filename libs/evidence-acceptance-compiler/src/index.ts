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
  acceptancePlanDigest,
  buildAcceptancePlan,
  compileAcceptancePlan,
  consumeAcceptancePlan,
  readCompiledAcceptancePlan,
  validateAcceptancePlan,
  type CompiledAcceptancePlan,
} from './acceptancePlan.js';
export { openApiResponseDigests } from './openApiResponses.js';
export {
  acceptanceCapabilities,
  acceptancePlanKind,
  acceptancePlanSchemaId,
  acceptancePlanVersion,
  generateAcceptancePlanSchema,
  type AcceptanceObligation,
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
  DomainSeed,
} from './types.js';
