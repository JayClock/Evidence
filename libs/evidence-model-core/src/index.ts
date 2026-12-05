/** @public Compatibility surface for callers that import CEL through model-core. */
export {
  analyzeCelExpression,
  type CelAnalysis,
  type CelCandidate,
  type CelDiagnostic,
  type CelDiagnosticCode,
  translateBusinessFormula,
  replaceBusinessFormulaToken,
  type BusinessFormula,
  type BusinessFormulaToken,
  evaluateRuleOnExample,
  type ExampleRuleInputs,
  celValueToJson,
  compileCelExpression,
  evaluateCelExpression,
  type CompiledCel,
  aliasFor,
  bindingsForAliases,
  collectCelCandidates,
  derivationRuleOf,
  timeoutExpressionFor,
  validateTypedValue,
} from '@evidence-poc/evidence-cel';
export {
  isTimestampText,
  jsonValuesEqual,
  normalizeJsonValue,
} from '@evidence-poc/evidence-schema';
export {
  evaluateScenario,
  createInteractiveScenarioSession,
  type ScenarioEvaluation,
} from './scenario/scenarioStudio.js';
export * from '@evidence-poc/evidence-ingestion';
export {
  deriveContextMapGraph,
  orderContractContexts,
} from './model/contextMap.js';
export { stableTopologicalOrder } from './model/topologicalOrder.js';

export {
  createDomainGraph,
  type DomainGraph,
  type FulfillmentPair,
} from './model/graph.js';
export {
  HEALTH_DIMENSIONS,
  inspectModelHealth,
  type ModelHealthIssue,
} from './model/modelHealth.js';

export * from './model/selectionContext.js';
export { deriveRenamedEntityKey } from './mutations/entityMutations.js';
export { ModelMutationError } from './mutations/errors.js';
export {
  MODEL_OPERATORS,
  type DualChannelOperatorName,
  type DualOperatorCommand,
  type ModelOperatorName,
  type OperatorCommand,
} from './operators/registry.js';
export { executeOperator } from './operators/execute.js';
export {
  RAW_PATCH_OPERATOR,
  MODEL_WRITE_OPERATOR_NAMES,
  modelOperatorLabel,
  prepareCommittedTransaction,
  type CommittedOperatorTransaction,
  type ExternalOperatorSource,
  type ModelPatchRequest,
  type ModelPatchResult,
  type ModelTransaction,
} from './session/transactions.js';
export {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  selectedEdgeIdOf,
} from './session/types.js';
export { applyModelPatches } from './session/jsonPatches.js';
export type { ModelSelection, ModelSessionEvent } from './session/types.js';

export {
  detectStoryDrift,
  type StoryDriftItem,
  type StoryDriftReason,
} from './diff/storyDrift.js';
export { diffDomainModels, type ModelDiff } from './diff/modelDiff.js';

export {
  buildKeyDataLedger,
  keyDataEntryOf,
  type KeyDataEntry,
} from './keyData/keyDataLedger.js';

export {
  createModelSession,
  type ModelSession,
} from './session/createModelSession.js';

export {
  MODEL_MANIFEST_PATH,
  MODEL_NON_SOURCE_TREES,
  MODEL_SOURCE_TREES,
  modelSourcePaths,
  parseModelSourceFiles,
  serializeDomainModel,
  stringifyModelJson,
  type ModelSourceFile,
  type ModelSourceParseResult,
} from './adapters/modelSourceFiles.js';

export {
  resolveStoryTraces,
  resolveStorySteps,
  resolveStoryFixtures,
  businessStorySteps,
  isBusinessStory,
  isBusinessStep,
  computeStepHash,
  type ResolvedStoryStep,
  type ResolvedStoryFixture,
} from './trace/storyResolver.js';
export {
  groupStoryTree,
  storyStepRole,
  type StoryTreeNode,
  type FlowSegmentRole,
} from './trace/storyTree.js';
export type {
  FlowFixtureTrace,
  FlowScenarioTrace,
  FlowStepTrace,
} from './trace/types.js';
export { formatBusinessQuantity } from './trace/businessQuantity.js';
export { whatIfRulesForStep } from './trace/whatIfRules.js';
export {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
  type WhatIfTrigger,
  type WhatIfTriggerEvaluation,
  type WhatIfTriggerCategory,
} from './trace/whatIfTriggers.js';
export {
  createWhatIfScenario,
  type WhatIfCompletionGap,
  type WhatIfExpectedItem,
  type WhatIfHypothesis,
  type WhatIfTraceInput,
} from './trace/whatIfScenario.js';

export {
  compiledDocument,
  type CompiledModelDocument,
} from './model/compiledDocument.js';

export { completenessFindings } from './validation/scope.js';

export {
  analyzeTraceability,
  extractRuleAttributeAccesses,
  type TraceabilityDocument,
} from './validation/traceability.js';

export {
  buildFmCheckReport,
  type FmCheckReport,
} from './validation/fmCheck.js';

export { derivedTraceability } from './derive/derivedDocuments.js';

export {
  buildRouteAddresses,
  childShape,
  type RouteAddress,
  type DeliveryBreachBranch,
  type DeliveryRouteMethod,
  type DeliveryRoutePurpose,
} from './delivery/routeAddressing.js';
export {
  indexStoryRoutes,
  selectFixtureRoute,
  selectStepRoute,
} from './delivery/storyRouteSelection.js';
export {
  createSegmentAllocator,
  createEntitySegmentAllocator,
  pluralSegmentOf,
  rawSegmentOf,
  operationIdFor,
  itemParameterOf,
} from './delivery/segments.js';
export {
  fieldFor,
  type DeliveryField,
  type DeliveryFieldReason,
} from './delivery/fieldOrigin.js';
export * from './delivery/capabilities.js';
export { createFulfillmentRuntime } from './runtime/fulfillmentRuntime.js';
export type * from './runtime/types.js';
export { parseResponsePath } from './scenario/responsePath.js';
export * from './scenario/capabilityExamples.js';
export { deriveValues as deriveExampleValues } from './runtime/rules.js';
