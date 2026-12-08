export {
  sliceDocumentByContext,
  summarizeDomainModel,
} from './model/contextSlice.js';
/** @public Compatibility surface for callers that import CEL through model-core. */
export {
  analyzeCelExpression,
  type CelCandidate,
  evaluateRuleOnExample,
  type ExampleRuleInputs,
  celValueToJson,
  compileCelExpression,
  aliasFor,
  bindingsForAliases,
  collectCelCandidates,
  derivationRuleOf,
  validateTypedValue,
} from '@evidence-poc/evidence-cel';
export { evaluateScenario } from './scenario/scenarioStudio.js';
export { storyStepInstanceId } from './scenario/storyStepInstanceId.js';
export {
  deriveContextMapGraph,
  orderContractContexts,
  type OrderedContractContext,
} from './model/contextMap.js';
export { stableTopologicalOrder } from './model/topologicalOrder.js';

export { analyzeEntityFocusReadiness } from './derive/entityFocusReadiness.js';
export {
  projectEntityLedgerRows,
  type EntityLedgerFacts,
  type LedgerRoute,
} from './derive/entityLedger.js';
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
export { negativeCoverageGaps } from './model/negativeCoverage.js';

export * from './model/selectionContext.js';
export { ModelMutationError } from './mutations/errors.js';
export {
  MODEL_OPERATORS,
  MODEL_OPERATOR_NAMES,
  type ModelOperatorName,
  type OperatorCommand,
} from './operators/registry.js';
export { executeOperator } from './operators/execute.js';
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

export { detectStoryDrift, type StoryDriftItem } from './diff/storyDrift.js';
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
  type ModelSourceIssue,
  type ModelSourceParseResult,
} from './adapters/modelSourceFiles.js';

export {
  resolveStoryTraces,
  resolveStorySteps,
  resolveStoryFixtures,
  resolveStory,
  computeStepHash,
  type ResolvedStoryStep,
  type ResolvedStoryFixture,
} from './trace/storyResolver.js';
export {
  buildForkTreeGroups,
  buildStoryFlowGroups,
  directForksOf,
  resolveModeledBreachOutcomes,
  storyStepRole,
  type ForkableStory,
  type ForkTreeNode,
  type ForkTreeGroup,
  type StoryFlowGroup,
  type FlattenedBreachStory,
  type FlowSegmentRole,
} from './trace/storyTree.js';
export type { FlowScenarioTrace, FlowStepTrace } from './trace/types.js';
export {
  previewJourneyStep,
  type JourneyRulePreview,
  type JourneyStepPreview,
} from './trace/journeyPreview.js';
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
  collectBlockedStorySteps,
  resolveWhatIfRequestTarget,
  type WhatIfCompletionGap,
  type WhatIfExpectedItem,
  type WhatIfHypothesis,
  type WhatIfTraceInput,
} from './trace/whatIfScenario.js';
export {
  projectModelStories,
  projectStoryFacts,
} from './story/flowStoryProjector.js';
export {
  buildWhatIfFocusContext,
  type WhatIfFocusContext,
} from './story/whatIfFocusContext.js';
export { storyRoleLabel } from './story/storyRoleLabel.js';
export { describeStoryExpectation } from './story/storyExpectation.js';
export type {
  BusinessStoryProjection,
  CausalPrerequisite,
  DocumentCardField,
  DocumentCardFieldEmphasis,
  DocumentCardFieldOrigin,
  DomainActivity,
  NextStepExpectation,
  StoryDocumentCard,
  StoryFulfillmentRequest,
  StoryNarrativeText,
  StoryPartyRef,
  StoryPrerequisiteFacts,
  StoryRole,
  StoryRoleRef,
  StoryScene,
  WhatIfContractContext,
} from './story/types.js';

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
  evaluateFmCheckContract,
  type FmCheckReport,
} from './validation/fmCheck.js';

export { digestOf } from './validation/modelDigest.js';

export {
  fmCheckIssues,
  keyDataSummaryOf,
  stageGateSummaryOf,
  finalizeSensorReport,
  buildSensorReport,
  type SensorSeverity,
  type SensorSource,
  type SensorIssue,
  type KeyDataDecision,
  type KeyDataSummary,
  type StageGateSummary,
  type ApiCoverageSummary,
  type SensorReport,
  type FmCheckIssuesInput,
  type KeyDataAuditReport,
  type StageGateReport,
} from './diagnostics/sensorReport.js';
export {
  splitSensorIssueTarget,
  sensorOperationKey,
  indexSensorIssues,
  createDiagnosticIndex,
  type DiagnosticStatus,
  type DiagnosticIndex,
} from './diagnostics/diagnosticIndex.js';

export { derivedTraceability } from './derive/derivedDocuments.js';

export {
  buildRouteAddresses,
  type RouteAddress,
  type DeliveryBreachBranch,
  type DeliveryRouteMethod,
} from './delivery/routeAddressing.js';
export {
  indexStoryRoutes,
  selectStepRoute,
} from './delivery/storyRouteSelection.js';
export {
  createSegmentAllocator,
  createEntitySegmentAllocator,
  pluralSegmentOf,
  rawSegmentOf,
} from './delivery/segments.js';
export { fieldFor, type DeliveryField } from './delivery/fieldOrigin.js';
export * from './delivery/capabilities.js';
export { createFulfillmentRuntime } from './runtime/fulfillmentRuntime.js';
export type * from './runtime/types.js';
export {
  parseResponsePath,
  readResponseField,
  readResponsePath,
} from './scenario/responsePath.js';
export * from './scenario/capabilityExamples.js';
export { deriveValues as deriveExampleValues } from './runtime/rules.js';
