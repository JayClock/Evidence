import type {
  EvidenceMcpAppClient,
  EvidenceMcpAppRequest,
  EvidenceMcpAppResult,
  McpPatchResult,
  McpOperationLookup,
} from '../types.js';
import {
  McpWriteOutcomeUnknownError,
  operationMetadata,
} from './operationRecovery.js';

/** Adapt the tool registry's typed reads and writes to the host's request entry. */
export function createMcpRequestClient(
  handle: (
    request: EvidenceMcpAppRequest,
    signal?: AbortSignal,
  ) => Promise<EvidenceMcpAppResult>,
  recovery = false,
): EvidenceMcpAppClient {
  const call = async <T extends EvidenceMcpAppResult>(
    request: EvidenceMcpAppRequest,
  ) => (await handle(request, operationMetadata.getStore()?.signal)) as T;
  return {
    getAppState: () => call({ method: 'get_app_state' }),
    getDomainModel: (input) => call({ method: 'get_domain_model', ...input }),
    getModelHistory: (input) => call({ method: 'get_model_history', ...input }),
    getScreenshot: (input) =>
      call({
        method: 'get_canvas_screenshot',
        ...(input.targetNodeId === undefined
          ? {}
          : { targetNodeId: input.targetNodeId }),
      }),
    async commitOperator(request) {
      const context = recovery ? operationMetadata.getStore() : undefined;
      const operationId = context?.input?.operationId;
      try {
        const result = await call<McpPatchResult>({
          method: 'commit_model_operator',
          request,
          ...(recovery && { trackOperation: true as const }),
          ...(operationId && { operationId }),
        });
        if (context) context.evidence = result.operation;
        return result;
      } catch (error) {
        if (!recovery) throw error;
        if (context && operationId)
          context.evidence = {
            operationId,
            status: 'unknown',
            reason: 'RECEIPT_UNAVAILABLE',
          };
        throw new McpWriteOutcomeUnknownError();
      }
    },
    ...(recovery && {
      getModelOperation: (operationId?: string) =>
        call<McpOperationLookup>({
          method: 'get_model_operation',
          operationId,
          control: operationMetadata.getStore()?.input?.control,
        }),
    }),
    readModelDiagnostics: (request) => call(request),
    runStageGate: (input) => call({ method: 'run_stage_gate', ...input }),
    getApiTopology: () => call({ method: 'get_api_topology' }),
    getApiNetworkNextHops: (input) =>
      call({ method: 'get_api_network_next_hops', ...input }),
    previewOpenApiContract: () => call({ method: 'preview_openapi_contract' }),
  };
}
