import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { model } from './settings.mjs';

// Include failed attempts when deciding whether any tool could write.
const reads = new Set([
  'get_app_state',
  'get_modeling_bootstrap_context',
  'get_focus_context',
  'get_domain_model',
  'get_model_history',
  'get_model_operation',
  'get_canvas_screenshot',
  'match_business_archetype',
  'inspect_context_map',
  'inspect_fulfillment_request',
  'search_model_entities',
  'search_model_flows',
  'get_aggregate_tree',
  'list_domain_stories',
  'inspect_story',
  'evaluate_rule_or_scenario',
  'scan_model_health',
  'run_sensors',
  'preflight_model_operator',
  'get_api_diff',
  'get_api_topology',
  'get_api_network_next_hops',
  'preview_flow_rename',
  'preview_openapi_contract',
  'run_stage_gate',
]);
export function readChecks(tools) {
  return {
    onlyKnownReads:
      tools.length > 0 &&
      tools.every((t) => reads.has(t.name) && typeof t.error === 'boolean'),
    successfulReads: tools.filter((t) => reads.has(t.name) && t.error === false)
      .length,
    failedReads: tools.filter((t) => reads.has(t.name) && t.error === true)
      .length,
  };
}

export function summarize(messages) {
  const responses = messages.filter((m) => m.role === 'assistant');
  const calls = responses.flatMap((m) =>
    m.content.filter((p) => p.type === 'toolCall'),
  );
  const results = messages.filter((m) => m.role === 'toolResult');
  const complete =
    responses.length > 0 &&
    responses.every(
      (m) =>
        m.provider === 'magpie' &&
        m.model === model &&
        ['toolUse', 'stop'].includes(m.stopReason),
    ) &&
    responses.at(-1).stopReason === 'stop' &&
    responses.at(-1).content.some((p) => p.type === 'text' && p.text?.trim());
  const tools = calls.map(({ id, name }) => {
    const result = results.find(
      (r) => r.toolCallId === id && r.toolName === name,
    );
    return { name, error: result?.isError ?? null };
  });
  const checks = readChecks(tools);
  return {
    complete,
    tools,
    ...checks,
    readOnly:
      complete &&
      checks.onlyKnownReads &&
      checks.successfulReads > 0 &&
      results.length === calls.length &&
      calls.every((call) => Boolean(call.id)) &&
      new Set(calls.map((call) => call.id)).size === calls.length,
  };
}
export async function readReceipt(workspace) {
  const dir = path.join(workspace, '.evidence/cache/sessions');
  const files = (await readdir(dir)).filter((file) => file.endsWith('.jsonl'));
  if (files.length !== 1)
    throw new Error('Expected a single desktop AI session.');
  const lines = await readFile(path.join(dir, files[0]), 'utf8');
  return summarize(
    lines
      .trim()
      .split(String.fromCharCode(10))
      .map((line) => JSON.parse(line).message)
      .filter(Boolean),
  );
}
