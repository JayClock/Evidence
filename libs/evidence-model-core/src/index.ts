export {
  rawSegmentOf,
  pluralSegmentOf,
  aggregateCollectionName,
} from './model/domainSegments.js';
export { aggregateTree, type AggregateNode } from './model/aggregateTree.js';
export {
  sliceDocumentByContext,
  summarizeDomainModel,
} from './model/contextSlice.js';
export { projectRehearsalFacts } from './trace/rehearsalFacts.js';
export { storyStepInstanceId } from './trace/storyStepInstanceId.js';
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

export * from './model/graphCapabilities.js';
export { diffDomainModels, type ModelDiff } from './diff/modelDiff.js';

export {
  buildKeyDataLedger,
  keyDataEntryOf,
  type KeyDataEntry,
} from './keyData/keyDataLedger.js';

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
  resolveJourney,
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
export type {
  FlowFixtureTrace,
  FlowScenarioTrace,
  EntityStoryRef,
  FlowStepTrace,
} from './trace/types.js';
export {
  previewJourneyStep,
  type JourneyRulePreview,
  type JourneyStepPreview,
} from './trace/journeyPreview.js';
export { formatBusinessQuantity } from './trace/businessQuantity.js';
export {
  collectBlockedStorySteps,
  whatIfRulesForStep,
} from './trace/whatIfRules.js';
export {
  projectModelStories,
  projectStoryFacts,
  storyActKeyOf,
} from './story/flowStoryProjector.js';
export {
  collectStepSupportingContext,
  type StepSupportingContext,
} from './story/storyNarrationContext.js';
export { businessTextValue } from './story/storyDocument.js';
export {
  computeStoryProjectionDiff,
  storyProjectionStepKey,
  type StoryProjectionDiff,
  type StoryStepDiff,
} from './story/storyProjectionDiff.js';
export { storyRoleLabel } from './story/storyRoleLabel.js';
export { synthesizeStructuralFlows } from './trace/structuralWalkthrough.js';
export {
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
  type FlowGapCategory,
  type FlowGapSlot,
  type FlowGapKind,
  type FlowPrefixProgress,
  type FlowReadinessInput,
} from './story/flowProgress.js';
export { describeStoryExpectation } from './story/storyExpectation.js';
export type {
  BusinessStoryProjection,
  StoryActSummary,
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
} from './story/types.js';

export {
  compiledDocument,
  type CompiledModelDocument,
} from './model/compiledDocument.js';

export {
  analyzeTraceability,
  extractRuleAttributeAccesses,
  ruleReadsClock,
  type TraceabilityDocument,
} from './validation/traceability.js';

export {
  buildFmCheckReport,
  evaluateFmCheckContract,
  type FmCheckReport,
} from './validation/fmCheck.js';

export { storyIssueLocation } from './validation/storyIssueLocation.js';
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
  deriveValues,
  executeRule,
  matchesRuleBinding,
  resolveRuleBindings,
  type RuleEvaluationContext,
  type RuleExecutionOutcome,
  type RuleFact,
} from './trace/ruleEvaluation.js';

export * from './story/storyReview.js';

export { matchBusinessArchetype } from './archetypes/businessArchetypes.js';

export {
  projectBoundaryIndependence,
  type BoundaryIndependence,
} from './projection/boundaryIndependence.js';
export {
  alignStoryVariations,
  variationExamples,
  type VariationAlignmentRow,
} from './projection/variationAlignment.js';
export { auditUnpairedRequests } from './validation/lintRules.js';
