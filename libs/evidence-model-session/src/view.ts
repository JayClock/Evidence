/** Runtime exports for browser projections. Operator implementations stay out of this graph. */
export type * from './index.js';
export { ModelMutationError } from './mutations/errors.js';
export {
  matchesCanvasFocus,
  selectionOperators,
} from './selection/selectionContext.js';
export {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  selectedEdgeIdOf,
} from './session/types.js';
export { createEditorProjection } from './session/editorProjection.js';
export { MODEL_OPERATOR_NAMES, modelOperatorLabel } from './operatorLabels.js';
