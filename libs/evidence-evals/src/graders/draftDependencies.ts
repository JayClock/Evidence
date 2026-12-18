import {
  isContractContext,
  isContractEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
} from '@evidence/schema';
import { z } from 'zod';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import type { ReplayFinding } from './replayPrefix.js';

const receipt = z.object({
  success: z.literal(true),
  saveStatus: z.literal('saved'),
  revision: z.int().nonnegative(),
  undoable: z.boolean(),
  appliedCommands: z.array(z.string()),
  createdIds: z.array(z.string().min(1)),
  createdEntities: z.array(z.object({ id: z.string().min(1) })),
});

function saved(output: unknown) {
  try {
    return receipt.safeParse(
      typeof output === 'string' ? JSON.parse(output) : output,
    ).data;
  } catch {
    return undefined;
  }
}

// Only a validation error or explicit transaction rejection proves that a
// failed call did not save anything. A lost response is ambiguous.
function rejected(output: unknown) {
  return (
    typeof output === 'string' &&
    /^(?:算子提交被拒绝：\S|Validation failed for tool "|MCP error -32602: Input validation error:)/u.test(
      output,
    )
  );
}

type Draft = Pick<
  EvidenceMetadata,
  'beforeDocument' | 'finalDocument' | 'toolCalls' | 'writeTools'
>;
const missing = (reason: string): ReplayFinding[] => [
  { verdict: 'missing', reason: 'draftDependencies: ' + reason },
];
const fail = (reason: string): ReplayFinding[] => [
  { verdict: 'fail', reason: 'draftDependencies: ' + reason },
];

/** Resolve dependencies by persisted entity identity. Tool names alone cannot
 * establish that a particular contract was saved before its requests. */
export function draftDependencyFindings({
  beforeDocument,
  finalDocument,
  toolCalls,
  writeTools,
}: Draft): ReplayFinding[] {
  const pending = new Map<string, string>();
  const seen = new Set<string>();
  const created = new Map<string, number>(
    beforeDocument.entities.map(({ id }) => [id, 0]),
  );
  const stories = new Set(beforeDocument.stories.map((s) => s.id));
  let revision = 0;
  for (const event of toolCalls) {
    const id = event.toolCallId;
    if (event.sessionUpdate === 'tool_call') {
      if (!id || seen.has(id)) return fail('duplicate or empty call ID');
      seen.add(id);
      pending.set(id, event.name ?? event.title);
      continue;
    }
    if (event.status !== 'completed' && event.status !== 'failed') continue;
    const name = pending.get(id);
    if (!name || (event.name && event.name !== name))
      return fail('unpaired receipt');
    pending.delete(id);
    if (!writeTools.includes(name)) continue;
    if (event.status === 'failed') {
      if (!rejected(event.rawOutput))
        return missing('unverified write rejection for ' + name);
      continue;
    }
    const commit = saved(event.rawOutput);
    if (!commit) return missing('missing saved receipt for ' + name);
    if (!commit.undoable) {
      if (
        commit.revision !== revision ||
        commit.appliedCommands.length ||
        commit.createdIds.length ||
        commit.createdEntities.length
      )
        return fail('inconsistent unchanged revision');
      continue;
    }
    if (
      commit.revision !== revision + 1 ||
      commit.appliedCommands.length !== 1 ||
      commit.appliedCommands[0] !== name
    )
      return fail('inconsistent saved revision for ' + name);
    revision = commit.revision;
    const ids = new Set(commit.createdIds);
    for (const entity of commit.createdEntities) {
      if (!ids.has(entity.id) || created.has(entity.id))
        return fail('inconsistent entity creation');
      created.set(entity.id, revision);
    }
    for (const story of finalDocument.stories)
      if (ids.has(story.id)) stories.add(story.id);
  }
  if (pending.size || !revision) return missing('incomplete draft writes');
  if (
    !finalDocument.stories.length ||
    finalDocument.stories.some((s) => !stories.has(s.id))
  )
    return missing('missing saved story');
  const entities = new Map(finalDocument.entities.map((e) => [e.id, e]));
  const requests = finalDocument.entities.filter(isFulfillmentRequest);
  const confirmations = finalDocument.entities.filter(
    isFulfillmentConfirmation,
  );
  if (!requests.length || !confirmations.length)
    return missing('missing fulfillment pair');
  const targets = (source: string) =>
    finalDocument.relationships
      .filter((edge) => edge.kind === 'references' && edge.sourceRef === source)
      .map((edge) => entities.get(edge.targetRef));
  for (const request of requests) {
    const context = entities.get(request.contextRef);
    const contract = targets(request.id).find(
      (e) => isContractEntity(e) && e.contextRef === request.contextRef,
    );
    if (
      !isContractContext(context) ||
      !contract ||
      !context.rootRefs?.includes(contract.id)
    )
      return fail('missing root contract for ' + request.key);
    const at = created.get(request.id);
    const rootAt = created.get(contract.id);
    const contextAt = created.get(context.id);
    if (at === undefined || rootAt === undefined || contextAt === undefined)
      return missing(
        'unverified contract or request creation for ' + request.key,
      );
    if (contextAt > rootAt || rootAt >= at)
      return fail('contract must precede ' + request.key);
  }
  for (const confirmation of confirmations) {
    const at = created.get(confirmation.id);
    if (at === undefined)
      return missing(
        'unverified confirmation creation for ' + confirmation.key,
      );
    const parents = targets(confirmation.id).filter(isFulfillmentRequest);
    // A request and confirmation can be committed atomically.
    if (
      !parents.length ||
      parents.some(
        (p) =>
          p.contextRef !== confirmation.contextRef ||
          (created.get(p.id) ?? Infinity) > at,
      )
    )
      return fail('missing or later request for ' + confirmation.key);
  }
  return [];
}
