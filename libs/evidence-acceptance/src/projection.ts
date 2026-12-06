/** Browser-safe acceptance compilation: no I/O, HTTP runner or native diff. */
export { projectAcceptanceTests } from './compiler/projectSuite.js';
export type {
  AcceptanceProjection,
  AcceptanceFlow,
  DerivedFlowMeta,
  AcceptanceStep,
  DomainSeed,
  AsyncPollSpec,
  StepNavigation,
} from './compiler/types.js';
