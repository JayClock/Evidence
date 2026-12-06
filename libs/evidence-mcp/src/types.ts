import type {
  ApiNetworkQuery,
  ApiNetworkQueryResult,
} from '@evidence-poc/evidence-api';
import type {
  ModelPatchRequest,
  ModelPatchResult,
  ModelSelection,
  WhatIfTriggerEvaluation,
} from '@evidence-poc/evidence-model-core';
import type { JsonPatchOperation } from '@evidence-poc/evidence-schema';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

/** Stable failure reasons a bridge call can report. */
export type EvidenceMcpErrorCode =
  | 'APP_NOT_RUNNING'
  | 'NO_ACTIVE_PROJECT'
  | 'NO_SELECTION'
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
    modelVersion: string;
    documentRevision: number;
  } | null;
  selection: ModelSelection | null;
  sensorsSummary: {
    blockCount: number;
    warnCount: number;
    decisionOwedCount: number;
    isStageGateReady: boolean;
  } | null;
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

export interface McpSelectedEntity {
  entity: unknown;
  context: unknown | null;
  incomingRelations: readonly unknown[];
  outgoingRelations: readonly unknown[];
  derivationRules: readonly unknown[];
  fulfillmentPair: {
    request: unknown;
    confirmations: readonly unknown[];
    completionRules: readonly unknown[];
    breachRules: readonly unknown[];
  } | null;
}

export interface McpKeyDataAudit {
  producedBy: 'native' | 'unavailable';
  keyDataCount: number;
  counts: Readonly<Record<string, number>>;
  needsDecision: readonly unknown[];
  derived: readonly unknown[];
  note: string;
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
  revision: number;
  undoable: boolean;
  diagnostics: readonly McpSensorIssue[];
  /** Display names from the exact snapshots on either side of this tool call. */
  changes?: ReadonlyArray<{
    id: string;
    label: string;
    kind: 'entity' | 'relationship';
    change: 'added' | 'modified' | 'removed';
  }>;
};

/** Logical contexts and the dependencies that cross their boundaries. */
export interface McpContextTopology {
  modelId: string;
  modelName: string;
  modelVersion: string;
  contexts: readonly {
    id: string;
    name: string;
    kind: 'channel' | 'fulfillment' | 'domain' | 'capability';
    supplies: readonly string[];
    consumes: readonly string[];
    routePrefixes: readonly string[];
    routes: readonly string[];
    routeCount: number;
  }[];
  links: readonly {
    from: string;
    to: string;
    kind: string;
    mode: string;
    label: string;
  }[];
  limitations: readonly string[];
}

/** The OpenAPI 3.1 document the model implies, plus where it came from. */
export interface McpOpenApiContract {
  modelId: string;
  modelVersion: string;
  pathCount: number;
  document: unknown;
  limitations: readonly string[];
}

export interface McpStageGateResult {
  passed: boolean;
  exitCode: number;
  blockingReasons: readonly string[];
}

/** Requests the stdio server sends across the local bridge. */
export type EvidenceMcpAppRequest =
  | { method: 'get_app_state' }
  | {
      method: 'get_domain_model';
      contextRef?: string;
      includeRules?: boolean;
    }
  | { method: 'get_selected_entity' }
  | { method: 'get_key_data_audit' }
  | { method: 'get_canvas_screenshot'; targetNodeId?: string }
  | {
      method: 'apply_model_patch';
      patch: McpPatchInput;
    }
  | McpDiagnosticRequest
  | { method: 'run_stage_gate'; target: 'api' }
  | { method: 'read_context_topology' }
  | ({ method: 'get_api_network_next_hops' } & ApiNetworkQuery)
  | { method: 'export_openapi_contract' };

export type McpDiagnosticRequest =
  | { method: 'run_sensors'; scope?: string }
  | { method: 'get_api_diff'; proposedPatches?: JsonPatchOperation[] }
  | { method: 'sync_api_projection' };

export interface McpDiagnosticResult {
  value: unknown;
}

export type EvidenceMcpAppResult =
  | McpAppState
  | McpDomainModel
  | McpSelectedEntity
  | McpKeyDataAudit
  | McpScreenshot
  | McpPatchResult
  | McpStageGateResult
  | McpContextTopology
  | McpOpenApiContract
  | ApiNetworkQueryResult
  | McpDiagnosticResult;

/** Only the local bridge sees the session credential. */
export interface McpBridgeContext {
  sessionToken?: string;
}

export interface McpBridgeRequest extends McpBridgeContext {
  id: string;
  request: EvidenceMcpAppRequest;
}

/**
 * What every MCP tool needs from the desktop.
 *
 * The stdio server talks to this through the local socket; the desktop main
 * process can also implement it in-process, which keeps the tools honest about
 * the data they expose.
 */
export interface EvidenceMcpAppClient {
  getAppState(): Promise<McpAppState>;
  getDomainModel(input: {
    contextRef?: string;
    includeRules?: boolean;
  }): Promise<McpDomainModel>;
  getSelectedEntity(): Promise<McpSelectedEntity>;
  getKeyDataAudit(): Promise<McpKeyDataAudit>;
  getScreenshot(input: { targetNodeId?: string }): Promise<McpScreenshot>;
  applyModelPatch(patch: McpPatchInput): Promise<McpPatchResult>;
  readModelDiagnostics(
    request: McpDiagnosticRequest,
  ): Promise<McpDiagnosticResult>;
  runStageGate(input: { target: 'api' }): Promise<McpStageGateResult>;
  /** Contexts, boundary crossings and open questions, from the saved model. */
  readContextTopology(): Promise<McpContextTopology>;
  getApiNetworkNextHops(input: ApiNetworkQuery): Promise<ApiNetworkQueryResult>;
  /** The OpenAPI 3.1 contract the saved model implies. */
  exportOpenApiContract(): Promise<McpOpenApiContract>;
}

export const MCP_SERVER_NAME = 'evidence-desktop';
export const MCP_SERVER_VERSION = '0.1.0';
