// Compatibility for callers using the model-core entry.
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
  isTimestampText,
  jsonValuesEqual,
  normalizeJsonValue,
  validateTypedValue,
} from '@evidence-poc/evidence-cel';
export {
  createScenarioStepDraft,
  evaluateScenario,
  type ScenarioEvaluation,
} from './scenario/scenarioStudio.js';
export * from '@evidence-poc/evidence-ingestion';
export {
  CONTEXT_MAP_LINK_LABELS,
  deriveContextMapGraph,
  orderContractContexts,
  type ContextMapGraph,
  type OrderedContractContext,
} from './model/contextMap.js';
export { stableTopologicalOrder } from './model/topologicalOrder.js';

export {
  createDomainGraph,
  type BreachChainNode,
  type BreachOutcomeBranch,
  type ClassifiedConfirmation,
  type DomainGraph,
  type FulfillmentPair,
  type PreContractPair,
} from './model/graph.js';
export {
  HEALTH_DIMENSIONS,
  inspectModelHealth,
  type HealthDimensionSummary,
  type ModelHealthIssue,
  type ModelHealthReport,
} from './model/modelHealth.js';

export * from './model/selectionContext.js';
export {
  ModelMutationError,
  type MutationErrorCode,
} from './mutations/errors.js';
export { responsibleRoleOptions } from './mutations/businessBindings.js';
export {
  MODEL_OPERATORS,
  type DualChannelOperatorName,
  type DualOperatorCommand,
  type ModelOperatorDefinition,
  type ModelOperatorName,
  type OperatorChannelScope,
  type OperatorCommand,
  type OperatorResultFor,
  type OperatorSource,
} from './operators/registry.js';
export {
  executeOperator,
  type OperatorExecutionResult,
} from './operators/execute.js';
export {
  RAW_PATCH_OPERATOR,
  modelOperatorLabel,
  prepareCommittedTransaction,
  type CommittedOperatorTransaction,
  type ExternalOperatorSource,
  type ModelPatchRequest,
  type ModelPatchResult,
  type ModelTransaction,
  type ModelWriteOperatorName,
} from './session/transactions.js';
export {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  selectedEdgeIdOf,
} from './session/types.js';
export { applyModelPatches } from './session/jsonPatches.js';
export type { ModelSelection, ModelSessionEvent } from './session/types.js';

export {
  diffDomainModels,
  type AttributeDiff,
  type DiffChangeType,
  type EntityDiff,
  type KeyDataDiff,
  type ModelDiff,
  type ModelDiffSummary,
  type RelationshipDiff,
  type RuleDiff,
  type StoryDiff,
} from './diff/modelDiff.js';

export {
  buildKeyDataLedger,
  keyDataEntryOf,
  type KeyDataEntry,
  type KeyDataLedger,
  type KeyDataProvider,
} from './keyData/keyDataLedger.js';

export {
  createModelSession,
  type ModelSession,
  type ModelSessionOptions,
  type OperatorDispatchResult,
} from './session/createModelSession.js';

export {
  MODEL_MANIFEST_PATH,
  MODEL_VERSION_ISSUE_CODE,
  MODEL_NON_SOURCE_TREES,
  MODEL_SOURCE_TREES,
  modelSourcePaths,
  parseModelSourceFiles,
  serializeDomainModel,
  stringifyModelJson,
  type ModelSourceFile,
  type ModelSourceIssue,
  type ModelSourceParseResult,
  type ParseOptions,
  type SerializeOptions,
} from './adapters/modelSourceFiles.js';

export { digestOf } from './validation/modelDigest.js';

export {
  resolveStoryTraces,
  resolveStorySteps,
  businessStorySteps,
  isBusinessStory,
  isBusinessStep,
  computeStepHash,
  type ResolvedStoryStep,
} from './trace/storyResolver.js';
export {
  groupStoryTree,
  storyStepRole,
  type StoryTreeNode,
  type FlowSegmentRole,
} from './trace/storyTree.js';
export type {
  FlowScenarioTrace,
  FlowStepTrace,
  StepFingerprintInput,
} from './trace/types.js';
export { formatBusinessQuantity } from './trace/businessQuantity.js';
export {
  whatIfDecisionRules,
  whatIfRulesForStep,
} from './trace/whatIfRules.js';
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
} from './trace/whatIfScenario.js';

export {
  compiledDocument,
  type CompiledModelDocument,
} from './model/compiledDocument.js';

export {
  ReadyScopeError,
  readyScope,
  type ReadyScopeReport,
  ScopeSelectionError,
  completenessGaps,
  completenessIssues,
  completenessFindings,
  fulfillmentResults,
  pairingGaps,
  referencesOf,
  selectScope,
} from './validation/scope.js';

export {
  analyzeTraceability,
  attributePath,
  extractRuleAttributeAccesses,
  type AttributeAccess,
  type TraceabilityConstraint,
  type TraceabilityDocument,
  type TraceabilityEdge,
  type TraceabilityNode,
} from './validation/traceability.js';

export {
  FM_CHECK_VERSION,
  buildFmCheckReport,
  type FmCheckOutcome,
  type FmCheckReport,
  type FmCheckRequest,
} from './validation/fmCheck.js';

export {
  auditContractContextConnectivity,
  auditDomainComponentNaming,
  type ModelAdvisory,
  type ModelAdvisoryCode,
} from './validation/lintRules.js';

export { derivedTraceability } from './derive/derivedDocuments.js';
