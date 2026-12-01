/** Browser-safe acceptance compilation: no I/O, HTTP runner or native diff. */
export {
  projectAcceptanceTests,
  type AcceptanceProjection,
  type AcceptanceFlow,
  type AcceptanceStep,
  type AsyncPollSpec,
  type StepNavigation,
} from './delivery/scenarioProjector.js';
