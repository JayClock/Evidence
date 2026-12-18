import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import type { CaseChecks } from './caseChecks.js';

type Trace = NonNullable<CaseChecks['evidenceTrace']>;
type Call = Extract<
  EvidenceMetadata['toolCalls'][number],
  { sessionUpdate: 'tool_call' }
>;

// Each isolated fixture starts at revision zero. Only a successful transaction
// increments it, even when a later tool fails while preparing its response.
const singleCommit = z.object({
  success: z.literal(true),
  revision: z.literal(1),
  undoable: z.literal(true),
  appliedCommands: z.tuple([z.literal('trace_evidence')]),
  saveStatus: z.literal('saved'),
  checkStatus: z.literal('no-blockers'),
});

function isSingleCommit(output: unknown) {
  try {
    return singleCommit.safeParse(
      typeof output === 'string' ? JSON.parse(output) : output,
    ).success;
  } catch {
    return false;
  }
}

/** Only exclude proven rejections from the write count. All calls still cost budget. */
export function receiptRecovery({
  toolCalls,
  turnEnds,
  writeTools,
}: EvidenceMetadata) {
  const started = new Map<string, Call>();
  const finished = new Set<string>();
  const rejected = new Set<string>();
  const failed: { call: Call; output: unknown }[] = [];
  const issues: string[] = [];
  let commitStart = -1;
  let lastFailure = -1;
  for (const [index, event] of toolCalls.entries()) {
    const id = event.toolCallId;
    if (event.sessionUpdate === 'tool_call') {
      if (!id || !event.name || started.has(id))
        issues.push('invalid tool request');
      started.set(id, event);
      if (
        failed.some(
          ({ call }) =>
            call.name === event.name &&
            isDeepStrictEqual(call.rawInput, event.rawInput),
        )
      )
        issues.push('repeated rejected input');
      continue;
    }
    const call = started.get(id);
    if (!call || finished.has(id) || (event.name && call.name !== event.name)) {
      issues.push('unpaired receipt');
      continue;
    }
    if (event.status !== 'failed' && event.status !== 'completed') continue;
    finished.add(id);
    const output = event.rawOutput;
    if (output == null) issues.push('missing tool receipt');
    const write = writeTools.includes(call.name ?? '');
    if (event.status === 'failed') {
      if (
        !call.rawInput ||
        failed.some(
          (prior) =>
            prior.call.name === call.name &&
            (isDeepStrictEqual(prior.output, output) ||
              isDeepStrictEqual(prior.call.rawInput, call.rawInput)),
        )
      )
        issues.push('missing input or repeated tool failure');
      if (write) {
        if (
          call.name === 'trace_evidence' &&
          typeof output === 'string' &&
          /^算子提交被拒绝：\S/u.test(output)
        )
          rejected.add(id);
        else issues.push('unverified write rejection');
      }
      failed.push({ call, output });
      lastFailure = index;
    } else if (write) {
      if (
        commitStart !== -1 ||
        call.name !== 'trace_evidence' ||
        !isSingleCommit(output)
      )
        issues.push('expected one saved trace at revision one');
      commitStart = toolCalls.indexOf(call);
    }
  }
  if (
    started.size !== finished.size ||
    turnEnds.length !== 1 ||
    turnEnds[0] !== toolCalls.length
  )
    issues.push('incomplete turn');
  if (commitStart <= lastFailure)
    issues.push('no corrected commit after failure');
  return { issues, rejected, failures: failed.length };
}

/** Strip the authorized additions, then compare the entire original model. */
export function receiptScopeMatches(
  { beforeDocument: before, finalDocument: after }: EvidenceMetadata,
  expected: Trace,
) {
  const entity = (key: string) => after.entities.find((e) => e.key === key);
  const anchor = entity(expected.anchorKey);
  const receipt = entity(expected.supportingKey);
  const gateway = entity(expected.roleKey);
  const derived = anchor?.attributes?.find(
    (a) => a.name === expected.derivedField,
  );
  const remaining = {
    ...after,
    entities: after.entities
      .filter((e) => e !== receipt && e !== gateway)
      .map((e) =>
        e !== anchor
          ? e
          : {
              ...e,
              attributes: e.attributes?.filter(
                (a) => a !== derived && a.name !== expected.referenceField,
              ),
            },
      ),
    relationships: after.relationships.filter(
      (edge) =>
        !(
          edge.kind === 'references' &&
          ((edge.sourceRef === anchor?.id && edge.targetRef === receipt?.id) ||
            (edge.sourceRef === receipt?.id && edge.targetRef === gateway?.id))
        ),
    ),
    rules: after.rules.filter((r) => r.id !== derived?.derivedByRuleRef),
  };
  return isDeepStrictEqual(remaining, before);
}
