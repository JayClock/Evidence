import type {
  StoryReviewRequest,
  JsonPatchOperation,
} from '@evidence/model-session/contracts';
import type {
  ApiNetworkQuery,
  ApiNetworkQueryResult,
  DeliveryTopologySummary,
} from '@evidence/api';
import type {
  ModelOperatorName,
  ModelPatchRequest,
  ModelPatchResult,
  ModelSelection,
  StoryReviewFocus,
} from '@evidence/model-session';
import type { FlowReadinessInput, ModelDiff } from '@evidence/model-core';
import type { WhatIfTriggerEvaluation } from '@evidence/fulfillment';
import type { DomainModelDocument } from '@evidence/schema';
import type { ImplementationQuery } from '@evidence/delivery-contracts';
import type { CheckFailure, ModelWriteReceipt } from './writeOutcomes.js';

/** Stable failure reasons a bridge call can report. */
export type EvidenceMcpErrorCode =
  | 'APP_NOT_RUNNING'
  | 'NO_ACTIVE_PROJECT'
  | 'NODE_NOT_FOUND'
  | 'SCREENSHOT_FAILED'
  | 'RENDERER_UNAVAILABLE'
  | 'PATCH_REJECTED'
  | 'INTERNAL_ERROR';

export class EvidenceMcpError extends Error {
  readonly code: EvidenceMcpErrorCode;

  constructor(code: EvidenceMcpErrorCode, message: string) {
    super(message);
    this.name = 'EvidenceMcpError';
    this.code = code;
  }
}

/** One sensor finding, projected for external agents. */
export interface McpSensorIssue {
  severity: 'block' | 'warn' | 'info';
  code: string;
  message: string;
  targetNodeId?: string;
  contextRef?: string;
}

export interface McpAppState {
  isRunning: boolean;
  activeProject: {
    rootPath: string;
    modelRoot: string;
    modelId: string;
    documentRevision: number;
  } | null;
  selection: ModelSelection | null;
  sensorsSummary: {
    blockCount: number;
    warnCount: number;
    decisionOwedCount: number;
    isStageGateReady: boolean;
  } | null;
  storyReviewFocus?: StoryReviewFocus;
  reviewRequest?: StoryReviewRequest;
  storyReadiness?: readonly FlowReadinessInput[];
  whatIf?: {
    request: { id: string };
    forkSource: { storyId: string; stepId: string; asOf?: string };
    verdict?: Pick<WhatIfTriggerEvaluation, 'attempts'>;
  };
  mcp: {
    connections: number;
    calls: number;
  };
}

export interface McpDomainModel {
  document: DomainModelDocument;
  summary: {
    contracts: number;
    fulfillments: number;
    entities: number;
    rules: number;
  };
}

export interface McpScreenshot {
  nodeId: string | null;
  width: number;
  height: number;
  mimeType: 'image/png';
  /** Base64 PNG captured without editor chrome. */
  data: string;
}

export type McpPatchInput = ModelPatchRequest;

export type McpPatchResult = ModelPatchResult & {
  receipt?: ModelWriteReceipt;
  revision: number;
  undoable: boolean;
  diagnostics: readonly McpSensorIssue[];
  operation?: McpOperationEvidence;
  /** Display names from the exact snapshots on either side of this tool call. */
  changes?: ReadonlyArray<{
    id: string;
    label: string;
    kind: 'entity' | 'relationship';
    change: 'added' | 'modified' | 'removed';
  }>;
};

export type McpOperationEvidence = {
  operationId: string;
  operator?: string;
} & (
  | {
      status: 'committed';
      revision: number;
      editorSessionId: string;
      checkpointId: string;
      sourceDigest: string;
      affectedIds?: readonly string[];
    }
  | {
      status: 'unknown' | 'not-executed' | 'rejected' | 'cancelled';
      reason?: string;
    }
);

export type McpOperationQuery = {
  method: 'get_model_operation';
  operationId?: string;
  /** Transport metadata, never taken from the model's tool arguments. */
  control?: { reserve: string } | { acknowledge: string };
};

export type McpOperationLookup = {
  operations: readonly McpOperationEvidence[];
  unavailable?: true;
};

/** Logical contexts and the dependencies that cross their boundaries. */
export type McpContextTopology = DeliveryTopologySummary;

/** The OpenAPI 3.1 document the model implies, plus where it came from. */
export interface McpOpenApiContract {
  modelId: string;
  pathCount: number;
  document: unknown;
  limitations: readonly string[];
}

export interface McpStageGateResult {
  passed: boolean;
  exitCode: number;
  blockingReasons: readonly string[];
}

type DomainModelReadOptions = {
  contextRef?: string;
  includeRules?: boolean;
  includeStories?: boolean;
};

type ModelHistoryReadOptions = {
  includeBaselineDiff?: boolean;
  limit?: number;
};

interface McpModelHistory {
  revision: number;
  total: number;
  transactions: readonly {
    operator: ModelOperatorName;
    rationale: string;
    affectedIds: readonly string[];
    createdIds: readonly string[];
  }[];
  baselineDiff?: ModelDiff | null;
}

/** Requests the tool registry sends to the editor host. */
export type EvidenceMcpAppRequest =
  | { method: 'get_app_state' }
  | ({ method: 'get_domain_model' } & DomainModelReadOptions)
  | ({ method: 'get_model_history' } & ModelHistoryReadOptions)
  | { method: 'get_canvas_screenshot'; targetNodeId?: string }
  | {
      method: 'commit_model_operator';
      request: McpPatchInput;
      operationId?: string;
      trackOperation?: true;
    }
  | McpOperationQuery
  | McpDiagnosticRequest
  | { method: 'run_stage_gate'; target: 'api' }
  | { method: 'get_api_topology' }
  | ({ method: 'get_api_network_next_hops' } & ApiNetworkQuery)
  | { method: 'preview_openapi_contract' };

export type McpDiagnosticRequest =
  | ({ method: 'get_implementation_context' } & ImplementationQuery)
  | { method: 'preflight_model_operator'; request: McpPatchInput }
  | {
      method: 'run_sensors';
      scope?: string;
      includeKeyDataDetails?: boolean;
      receiptId?: string;
    }
  | {
      method: 'get_api_diff';
      proposedPatches?: JsonPatchOperation[];
      refreshSensors?: boolean;
    };

export interface McpDiagnosticResult {
  value: unknown;
  receipt?: ModelWriteReceipt;
  receiptUnavailable?: CheckFailure;
}

export type EvidenceMcpAppResult =
  | McpAppState
  | McpDomainModel
  | McpModelHistory
  | McpScreenshot
  | McpPatchResult
  | McpOperationLookup
  | McpStageGateResult
  | McpContextTopology
  | McpOpenApiContract
  | ApiNetworkQueryResult
  | McpDiagnosticResult;

/** Only the local bridge sees the session credential. */
export interface McpBridgeContext {
  sessionToken?: string;
}

/**
 * Host boundary for workspace state, snapshots, commits and diagnostics.
 * Pure document queries reuse the model registry's loadDocument port.
 *
 * The registry uses the same application interface in desktop and in-process evaluations.
 */
export interface EvidenceMcpAppClient {
  getAppState(): Promise<McpAppState>;
  getDomainModel(input: DomainModelReadOptions): Promise<McpDomainModel>;
  getModelHistory(input: ModelHistoryReadOptions): Promise<McpModelHistory>;
  getScreenshot(input: { targetNodeId?: string }): Promise<McpScreenshot>;
  commitOperator(request: McpPatchInput): Promise<McpPatchResult>;
  getModelOperation?(operationId?: string): Promise<McpOperationLookup>;
  readModelDiagnostics(
    request: McpDiagnosticRequest,
  ): Promise<McpDiagnosticResult>;
  runStageGate(input: { target: 'api' }): Promise<McpStageGateResult>;
  /** Contexts, boundary crossings and open questions, from the saved model. */
  getApiTopology(): Promise<McpContextTopology>;
  getApiNetworkNextHops(input: ApiNetworkQuery): Promise<ApiNetworkQueryResult>;
  /** The OpenAPI 3.1 contract the saved model implies. */
  previewOpenApiContract(): Promise<McpOpenApiContract>;
}

export const MCP_SERVER_NAME = 'evidence-desktop';
export const MCP_SERVER_VERSION = '0.1.0';
