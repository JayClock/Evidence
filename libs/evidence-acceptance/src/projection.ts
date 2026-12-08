/** Browser-safe acceptance compilation: no I/O, HTTP runner or native diff. */
export {
  negativeDefensesOf,
  routeNegativeCasesOf,
  byNegativeStatus,
  groupRouteNegativeCases,
  type RouteNegativeCase,
} from './compiler/negativeDefenses.js';
export { projectAcceptanceTests } from './compiler/projectSuite.js';
export { acceptanceTiers, negativeDerivationRules } from './compiler/types.js';
export type {
  AcceptanceProjection,
  NetworkCoverage,
  AcceptanceFlow,
  DerivedFlowMeta,
  RuleCounterexampleMeta,
  AcceptanceStep,
  DomainSeed,
} from './compiler/types.js';
