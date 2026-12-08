import type {
  EvidenceMcpAppClient,
  EvidenceMcpAppRequest,
  EvidenceMcpAppResult,
} from '../types.js';

/** Adapt the tool registry's typed reads and writes to the host's request entry. */
export function createMcpRequestClient(
  handle: (request: EvidenceMcpAppRequest) => Promise<EvidenceMcpAppResult>,
): EvidenceMcpAppClient {
  const call = async <T extends EvidenceMcpAppResult>(
    request: EvidenceMcpAppRequest,
  ) => (await handle(request)) as T;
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
    commitOperator: (request) =>
      call({ method: 'commit_model_operator', request }),
    readModelDiagnostics: (request) => call(request),
    runStageGate: (input) => call({ method: 'run_stage_gate', ...input }),
    getApiTopology: () => call({ method: 'get_api_topology' }),
    getApiNetworkNextHops: (input) =>
      call({ method: 'get_api_network_next_hops', ...input }),
    previewOpenApiContract: () => call({ method: 'preview_openapi_contract' }),
  };
}
