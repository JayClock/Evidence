export {
  resolveEffectiveRoutes,
  computeLockedRouteIds,
  type CandidateRouteEntry,
} from './delivery/routeSelection.js';
export type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
export { weaveHypermedia, deriveJourneys } from './http/hateoasWeaver.js';
export {
  halLinksFor,
  halTemplatesFor,
  hypermediaFormatOf,
  HYPERMEDIA_MEDIA_TYPES,
  EVIDENCE_CURIE,
  type HypermediaFormat,
  type HypermediaAffordance,
  type HalFormsProperty,
  type HalFormsTemplate,
  type HypermediaLink,
} from './http/hypermedia.js';
export {
  resolveRuntimeHypermedia,
  type LinkDecision,
} from './http/runtimeLinks.js';

export {
  ContextDeliveryBlockedError,
  planContextDelivery,
  type ContextDelivery,
  type ContextDeliveryPlan,
} from './delivery/contextDelivery.js';
export {
  contextDeliveryFiles,
  verifyContextDelivery,
  writeContextDelivery,
  type ContextSyncResult,
} from './delivery/contextDeliveryOutput.js';
export type { EvidenceApiSnapshot, ApiJourneyStep } from './types.js';

export {
  diagnosticToJson,
  errorDiagnostic,
  gapDiagnostic,
  hasErrors,
  hasGaps,
  normalizeDiagnostics,
  type Diagnostic,
  type DiagnosticCategory,
  type DiagnosticSeverity,
} from './diagnostics.js';

export { canonicalJson } from './canonicalJson.js';

export {
  API_DESIGN_SECTIONS,
  loadDesign,
  readPublishedContract,
  readPublishedHypermediaFormat,
  normalizeDesignDocument,
  type RouteOverlay,
  type JourneyOverlay,
  validateProjection,
  type DesignDocument,
  type LoadDesignResult,
} from './loader/apiLoader.js';

export {
  checkReportProblem,
  digestBytes,
  loadModel,
  loadModelFromDocument,
  partyRolesPlayedByParticipants,
  type LoadModelDocumentOptions,
  type ModelIndex,
  type ModelSnapshot,
  type LoadModelResult,
} from './adapter/modelAdapter.js';

export {
  inspectSummary,
  type InspectEntry,
  type InspectSummary,
} from './inspect.js';

export { componentName } from './delivery/schemaName.js';
export { allowedCallerRoleRefs } from './delivery/addressing.js';

export {
  TOOL_NAME,
  TOOL_VERSION,
  renderOutputs,
  writeOutput,
} from './renderer/outputRenderer.js';

export {
  buildProjection,
  isComplete,
  type BuildProjectionInput,
  type BuildProjectionResult,
  type Projection,
} from './projector.js';

export {
  buildDeliveryRoutes,
  fieldFor,
  type DeliveryBreachBranch,
  type DeliveryExample,
  type DeliveryField,
  type DeliveryFieldReason,
  type DeliveryRoute,
  type DeliveryRouteMethod,
  type DeliveryRoutePurpose,
  type DeliveryRouteResponse,
} from './delivery/routes.js';

export { deliveryFilesOf, type DeliveryFile } from './delivery/files.js';

export {
  createSegmentAllocator,
  operationIdFor,
  rawSegmentOf,
  serviceIdOf,
} from './delivery/segments.js';

export {
  buildDeliveryTopology,
  type DeliveryLink,
  type DeliveryLinkMode,
  type DeliveryService,
  type DeliveryServiceKind,
  type DeliveryTopology,
} from './delivery/topology.js';

export {
  buildDelivery,
  buildDeliveryContract,
  type DeliveryBundle,
  type DeliveryContract,
} from './delivery/delivery.js';

export { compareText, sortedText } from './order.js';
export type { JsonObject } from './types.js';

export { API_SCHEMA, API_SCHEMA_TEXT } from './schemas/apiSchema.js';
export {
  API_PROJECTION_SCHEMA,
  API_PROJECTION_SCHEMA_TEXT,
} from './schemas/apiProjectionSchema.js';

export {
  serviceContractsOf,
  validateDeliveryExamples,
} from './delivery/modelDelivery.js';
export { assertOpenApiContract } from './openapi/validateContract.js';
export { reviewExamplesOf } from './openapi/contractBuilder.js';

export {
  bindStoryFlowsToRoutes,
  storyRefsByRoute,
  type BoundStoryFixture,
  type BoundStoryFlow,
  type BoundStoryStep,
  type RouteStoryRef,
} from './delivery/storyBinding.js';
