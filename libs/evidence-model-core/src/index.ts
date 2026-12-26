export {
  LIFECYCLE_STAGES,
  evidenceStageOf,
  lifecycleStageOf,
} from './model/lifecycle.js';
export {
  KEY_DATA_SOURCE_LABELS,
  classifyKeyDataSource,
  isKeyDataDecisionOwed,
  type KeyDataSourceKind,
} from './keyData/keyDataSource.js';
export {
  rawSegmentOf,
  pluralSegmentOf,
  aggregateCollectionName,
} from './model/domainSegments.js';
export {
  aggregatePaths,
  rootedAggregatePaths,
} from './model/aggregatePaths.js';
export { aggregateTree, type AggregateNode } from './model/aggregateTree.js';
export {
  sliceDocumentByContext,
  summarizeDomainModel,
} from './model/contextSlice.js';
export { projectRehearsalFacts } from './trace/rehearsalFacts.js';
export {
  indexStoryBindings,
  storyEvidenceEdges,
  storyEvidenceLocation,
  storyReferenceIssues,
  type StoryBindingDiagnostic,
  type StoryEvidenceEdge,
  type StoryEvidenceLocation,
  type StoryReferenceIssue,
} from './trace/storyBindings.js';
export { storyStepInstanceId } from './trace/storyStepInstanceId.js';
export {
  deriveContextMapGraph,
  orderContractContexts,
  type OrderedContractContext,
} from './model/contextMap.js';
export { stableTopologicalOrder } from './model/topologicalOrder.js';

export { analyzeEntityFocusFacts } from './derive/entityFocusFacts.js';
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
  storyReplaySource,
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
  StoryStepLocation,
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
  createStoryIndex,
  projectModelStories,
  projectStoryFacts,
  storyActKeyOf,
  type StoryIndex,
  type StoryProjectionResult,
} from './story/flowStoryProjector.js';
export {
  analyzeStoryFlows,
  applyStoryAnalysis,
  type StoryFlowAnalysis,
} from './story/storyAnalysis.js';
export {
  collectStepSupportingContext,
  type StepSupportingContext,
} from './story/storyNarrationContext.js';
export {
  businessTextValue,
  receiptCalculation,
  receiptFieldValue,
} from './story/storyDocument.js';
export {
  computeStoryProjectionDiff,
  storyProjectionStepKey,
  type StoryProjectionDiff,
  type StoryStepDiff,
} from './story/storyProjectionDiff.js';
export { storyRoleLabel } from './story/storyRoleLabel.js';
export {
  summarizeStoryReceipt,
  summarizeStoryReceiptFields,
} from './story/storyReceiptSummary.js';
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
  StoryFieldHop,
  StoryBusinessChange,
  StoryStateChangeObservation,
  StoryFulfillmentRequest,
  StoryNarrativeText,
  StoryPartyRef,
  StoryPrerequisiteFacts,
  StoryRole,
  StoryRoleRef,
  StoryReceiptDerivation,
  StoryReceiptOperand,
  StoryReceiptSource,
  StoryScene,
} from './story/types.js';

export {
  compiledDocument,
  type CompiledModelDocument,
} from './model/compiledDocument.js';

export {
  analyzeTraceability,
  extractRuleAttributeAccesses,
  resolveRuleFieldReads,
  ruleReadsClock,
  type TraceabilityDocument,
} from './validation/traceability.js';

export {
  buildFmCheckReport,
  evaluateFmCheckContract,
  evaluateModelCheck,
  modelCheckOf,
  type FmCheckReport,
} from './validation/fmCheck.js';
export {
  modelCheckSchema,
  modelCheckEvaluationSchema,
  readModelCheck,
  readModelCheckEvaluation,
  generateModelCheckSchema,
  generateModelCheckEvaluationSchema,
  type ModelCheck,
  type ModelCheckEvaluation,
} from './validation/fmCheckSchema.js';

export {
  generateSemanticResultSchema,
  readSemanticResult,
  readSemanticTermKey,
  semanticFieldSourceOf,
  semanticQueryOf,
  semanticResultSchema,
  semanticTermKey,
  semanticTermEntityIds,
  semanticTermSchema,
  type SemanticResult,
  type SemanticMatch,
  type SemanticFieldSource,
  type SemanticTerm,
} from './model/semanticResult.js';
export { storyStepLocationSchema } from './trace/types.js';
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

export {
  deriveValues,
  executeRule,
  matchesRuleBinding,
  resolveRuleBindings,
  type RuleEvaluationContext,
  RuleBindingError,
  type RuleExecutionOutcome,
  type RuleFact,
} from './trace/ruleEvaluation.js';

export * from './story/storyReview.js';

export { businessCatalog } from './archetypes/catalog.js';
export { businessPresets } from './archetypes/presets.js';
export {
  matchBusinessArchetype,
  matchBusinessPatterns,
} from './archetypes/businessArchetypes.js';

export {
  projectBoundaryIndependence,
  zoomableContextForStep,
  type BoundaryIndependence,
} from './projection/boundaryIndependence.js';
export {
  alignStoryVariations,
  variationExamples,
  type VariationAlignmentRow,
} from './projection/variationAlignment.js';
export { auditUnpairedRequests } from './validation/lintRules.js';

export {
  projectGlossary,
  traceGlossaryImpact,
  type GlossaryField,
  type GlossaryImpact,
  type GlossaryObject,
  type GlossaryProjection,
  type GlossaryRule,
  type GlossaryTerm,
} from './model/glossaryTerms.js';
export {
  createWorkspaceSearchRecords,
  indexGlossaryDiagnostics,
  indexGlossaryOccurrences,
  indexGlossaryRoutes,
  type GlossaryOccurrence,
  type GlossaryRoute,
  type GlossaryRouteIndex,
  type GlossaryRouteRecord,
  type GlossaryStoryIndex,
  type WorkspaceSearchRecords,
} from './trace/glossaryOccurrences.js';
export {
  indexStoryEntitySteps,
  indexStoryFlowSteps,
  indexStorySteps,
  matchesStoryLocation,
  readStoryRoute,
  storyEntityOccurrences,
  storyLocationKey,
  storyStepLocation,
  uniqueMatch,
} from './trace/storyLocations.js';

export {
  projectVariationComparison,
  variationRouteBindings,
  type VariationComparisonClass,
  type VariationComparisonField,
  type VariationComparisonRow,
} from './projection/variationComparison.js';

// Domain queries
export { createReadStoryResolver } from './queries/readStorySources.js';
export {
  domainHierarchy,
  indexAggregateOwnerParties,
  indexDomainHierarchies,
  rootedAggregateRefs,
  type DomainHierarchy,
} from './queries/domainHierarchy.js';
export { isDomainParticipant } from './queries/domainParticipant.js';
export {
  channelEntryHost,
  channelParticipantReferences,
  channelSubjectInputs,
  type ChannelSubjectInput,
  isChannelEvidence,
  isNegotiationReference,
} from './queries/channelNegotiation.js';
export {
  buildStoryDependencyGraph,
  deriveStoryStepInputs,
  storyStepObservations,
  storyCapabilitySource,
  copyObservedCapabilityAliases,
  validateStoryStepValues,
  type StoryStepInput,
  type StoryStepObservation,
  type StoryStepValueIssue,
  storyLineage,
  storyLineageFixtures,
  type StoryFactOrigin,
  type StoryCallFrame,
  storyLineageSteps,
  storyRehearsalValues,
} from './queries/storyLineage.js';
export {
  isStoryEvidenceSlot,
  isStoryWorkObject,
  listStoryWorkObjects,
  type StoryWorkObjectEntity,
  type StoryWorkObjectKind,
} from './queries/storyWorkObject.js';

export {
  resolveJourneyLineage,
  JourneyLineageError,
} from './queries/journeyLineage.js';

// Static validation
export {
  DomainModelDocumentSchema,
  assertValidDomainModel,
  strictValidateDomainModel,
} from './validation/strictValidate.js';
export {
  DomainModelValidationError,
  type ValidationCode,
  type ValidationResult,
} from './validation/errors.js';
export {
  entityPlacementIssues,
  isAllowedRoleContext,
  type EntityPlacementIssue,
} from './validation/validateEntity.js';
export {
  contractSourceIssue,
  validateAttributeSource,
} from './validation/validateAttributeSource.js';
export {
  isAllowedPlaysRoleEndpoints,
  isAllowedReferenceEndpoints,
  isAllowedSignsEndpoints,
  referenceConstraintIssues,
  signingContextsOf,
} from './validation/validateRelationship.js';
export { ruleTriggerIssues } from './validation/validateRuleTrigger.js';

export {
  isProjectTemplateId,
  starterModelAssetNames,
  starterModelTemplates,
  type ProjectTemplateId,
  type ProjectTemplateMeta,
} from './starterModelRegistry.js';
