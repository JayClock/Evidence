/** Browser-safe acceptance compilation: no I/O, HTTP runner or native diff. */
export { projectAcceptanceTests } from './compiler/projectSuite.js';
export { acceptanceTiers, negativeDerivationRules } from './compiler/types.js';
export type {
  AcceptanceTier,
  DerivedRule,
  StagePolicy,
  AcceptanceProjection,
  NetworkCoverage,
  AcceptanceFlow,
  DerivedFlowMeta,
  RuleCounterexampleMeta,
  AcceptanceStep,
  DomainSeed,
  AsyncPollSpec,
  StepNavigation,
} from './compiler/types.js';
