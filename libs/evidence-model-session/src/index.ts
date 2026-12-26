export {
  describeSelectionContext,
  matchesCanvasFocus,
  selectedEntityDetails,
  selectionOperators,
  type SelectionOperator,
} from './selection/selectionContext.js';
export { ModelMutationError } from './mutations/errors.js';
export {
  MODEL_OPERATORS,
  MODEL_OPERATOR_NAMES,
  type ModelOperatorName,
  type OperatorCommand,
} from './operators/registry.js';
export { executeOperator, type MaintainReads } from './operators/execute.js';
export { createReadStorySynthesizer } from './operators/readStorySynthesizer.js';
export {
  operatorDiagnosticOf,
  type OperatorDiagnostic,
} from './operators/operatorDiagnostics.js';
export {
  modelOperatorLabel,
  prepareCommittedTransaction,
  type CommittedOperatorTransaction,
  type ExternalOperatorSource,
  type ModelPatchRequest,
  type ModelPatchResult,
  type ModelTransaction,
  type OperatorSource,
} from './session/transactions.js';
export {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  selectedEdgeIdOf,
} from './session/types.js';
export { applyModelPatches } from './session/jsonPatches.js';
export type { ModelSelection, ModelSessionEvent } from './session/types.js';

export {
  createModelSession,
  type ModelSession,
  type TurnCheckpoint,
} from './session/createModelSession.js';
export {
  StoryReviewFocusSchema,
  type StoryReviewComment,
  type StoryReviewFocus,
} from './selection/storyReviewFocus.js';

export * from './mutations/storyCascadeGc.js';

export {
  EntityRefSchema,
  findEntityByRef,
  resolveEntityInDraft,
} from './mutations/resolveRef.js';
export * from './session/editorProjection.js';
