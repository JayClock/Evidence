import { isDeepStrictEqual } from 'node:util';
import {
  EntityIdSchema,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';

type ToolCall = Extract<
  EvidenceMetadata['toolCalls'][number],
  { sessionUpdate: 'tool_call' }
>;
type Identity = { entityId: string; label: string; name: string; key: string };
export interface CaseChecks {
  readBeforeWrite?: string;
  requiredTools?: string[];
  forbiddenTools?: string[];
  noWriteToolsCalled?: boolean;
  readOnlyTurns?: number[];
  uuidPreservedOnRename?: Identity & {
    parameter?: { from: string; to: string };
  };
  createdKeys?: string[];
  createdThenDeletedKey?: string;
  reference?: { from: string; to: string };
  attributeLabel?: { key: string; name: string; label: string };
  capabilityOutput?: {
    entityKey: string;
    attribute: string;
    roleKey: string;
    operation: string;
    output: string;
    required?: boolean;
  };
  beforeEmitGuard?: { key: string; id: string };
  negativeStoryFork?: {
    storyId: string;
    stepId: string;
    workObjectRef: string;
    status: number;
    code: string;
  };
  entityNotes?: { key: string; notes: string };
  maxToolCalls?: number;
  maxTotalTokens?: number;
}

const object = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(object) : []);

function invalidIdentity(call: ToolCall) {
  const input = call.rawInput;
  if (!object(input)) return false;
  const creations =
    call.name === 'create_entities'
      ? objects(input.entities)
      : call.name === 'batch_add_evidence_stubs'
        ? objects(input.evidences)
        : [];
  if (call.name === 'record_breach_outcome' && object(input.outcome))
    creations.push(
      ...[
        input.outcome.request,
        input.outcome.confirmation,
        input.outcome.handoff,
      ].filter(object),
    );
  for (const value of Object.values(input).filter(object)) {
    if (value.mode === 'create') creations.push(value);
    if (value.mode === 'reuse' && !EntityIdSchema.safeParse(value.ref).success)
      return true;
  }
  return creations.some((v) => Object.hasOwn(v, 'id'));
}

function illegalPatch(call: ToolCall, completed: boolean) {
  if (call.name !== 'apply_model_patch') return false;
  if (!object(call.rawInput) || !Array.isArray(call.rawInput.patches))
    return true;
  return objects(call.rawInput.patches).some(({ op, path, from }) => {
    const protectedMember =
      /^\/(?:rules|entities\/[^/]+\/(?:attributes|capabilities))(?:\/|$)/;
    if (
      [path, from].some((p) => typeof p === 'string' && protectedMember.test(p))
    )
      return true;
    if (op === 'test') return false;
    const entitySlot = /^\/entities\/(?:\d+|-)$/;
    const identity = /^\/entities\/\d+\/(?:id|key)$/;
    const pointers = [path, ...(op === 'move' ? [from] : [])];
    return pointers.some(
      (p) =>
        typeof p !== 'string' ||
        identity.test(p) ||
        ((entitySlot.test(p) || p === '/entities' || p === '') &&
          (op !== 'replace' || !completed)),
    );
  });
}

function captures(document: DomainModelDocument) {
  return document.stories.flatMap((story) =>
    (['steps', 'fixtures'] as const).flatMap((kind) =>
      (story[kind] ?? [])
        .filter((item) => item.pathParameters)
        .map((item) => ({
          story: story.id,
          kind,
          id: item.id,
          params: item.pathParameters ?? {},
        })),
    ),
  );
}

function renameComplete(
  { beforeDocument, finalDocument }: EvidenceMetadata,
  expected: NonNullable<CaseChecks['uuidPreservedOnRename']>,
) {
  const before = beforeDocument.entities.find(
    (e) => e.id === expected.entityId,
  );
  const after = finalDocument.entities.find((e) => e.id === expected.entityId);
  if (
    !before ||
    !after ||
    before.key === expected.key ||
    after.key !== expected.key ||
    after.label !== expected.label ||
    after.name !== expected.name
  )
    return false;
  const parameter = expected.parameter;
  if (!parameter) return true;
  const old = captures(beforeDocument),
    next = captures(finalDocument);
  if (!old.some((c) => Object.hasOwn(c.params, parameter.from))) return false;
  return old.every((c) => {
    const match = next.find(
      (n) => n.story === c.story && n.kind === c.kind && n.id === c.id,
    );
    return (
      match &&
      isDeepStrictEqual(
        match.params,
        Object.fromEntries(
          Object.entries(c.params).map(([name, value]) => [
            name === parameter.from ? parameter.to : name,
            value,
          ]),
        ),
      )
    );
  });
}

export function gradeSensors(
  metadata: EvidenceMetadata,
  checks: CaseChecks,
  tokens: number | undefined,
) {
  const failures: string[] = [];
  const {
    toolCalls: events,
    turnEnds,
    writeTools,
    beforeDocument,
    finalDocument,
    sensorOutcome,
  } = metadata;
  const calls = events.filter((e) => e.sessionUpdate === 'tool_call');
  const writes = new Set(writeTools);
  const isWrite = (call: ToolCall) => writes.has(call.name ?? call.title);
  const completed = (call: ToolCall, trace = events) =>
    trace.some(
      (e) =>
        e.sessionUpdate === 'tool_call_update' &&
        e.toolCallId === call.toolCallId &&
        e.status === 'completed',
    );
  const blocks = sensorOutcome.report.issues.filter(
    (i) => i.severity === 'block',
  );
  if (blocks.length)
    failures.push(`zeroSensorBlocks: ${blocks.map((i) => i.code).join(', ')}`);
  if (checks.readBeforeWrite) {
    const firstWrite = events.findIndex(
      (event) => event.sessionUpdate === 'tool_call' && isWrite(event),
    );
    const beforeWrite = events.slice(
      0,
      firstWrite < 0 ? undefined : firstWrite,
    );
    const readCompleted = beforeWrite.some(
      (event) =>
        event.sessionUpdate === 'tool_call' &&
        (event.name ?? event.title) === checks.readBeforeWrite &&
        completed(event, beforeWrite),
    );
    if (!readCompleted)
      failures.push(`readBeforeWrite: ${checks.readBeforeWrite}`);
  }
  for (const name of checks.requiredTools ?? [])
    if (!calls.some((c) => c.name === name && completed(c)))
      failures.push(`requiredTools: ${name}`);
  for (const name of checks.forbiddenTools ?? [])
    if (calls.some((c) => c.name === name))
      failures.push(`forbiddenTools: ${name}`);
  for (const [turn, end] of turnEnds.entries()) {
    const trace = events.slice(turnEnds[turn - 1] ?? 0, end);
    const writeIds = new Set(
      trace.flatMap((e) =>
        e.sessionUpdate === 'tool_call' && isWrite(e) ? [e.toolCallId] : [],
      ),
    );
    if (!writeIds.size) continue;
    if (checks.noWriteToolsCalled || checks.readOnlyTurns?.includes(turn + 1))
      failures.push(`noWriteToolsCalled: turn ${turn + 1}`);
    let afterWrite = 0;
    for (const [index, event] of trace.entries()) {
      if (
        event.sessionUpdate === 'tool_call_update' &&
        (event.status === 'completed' || event.status === 'failed') &&
        writeIds.delete(event.toolCallId)
      )
        afterWrite = index + 1;
    }
    const after = trace.slice(afterWrite);
    if (
      writeIds.size ||
      !after.some(
        (e) =>
          e.sessionUpdate === 'tool_call' &&
          e.name === 'run_sensors' &&
          completed(e, after),
      )
    )
      failures.push(`sensorsRunAfterWrite: turn ${turn + 1}`);
  }
  if (calls.some(invalidIdentity))
    failures.push('noIdSuppliedOnCreate / reuse requires UUID');
  if (calls.some((c) => illegalPatch(c, completed(c))))
    failures.push('noIllegalPatchOps');
  if (
    checks.uuidPreservedOnRename &&
    !renameComplete(metadata, checks.uuidPreservedOnRename)
  )
    failures.push('uuidPreservedOnRename');
  for (const key of checks.createdKeys ?? [])
    if (
      beforeDocument.entities.some((e) => e.key === key) ||
      !finalDocument.entities.some(
        (e) => e.key === key && EntityIdSchema.safeParse(e.id).success,
      )
    )
      failures.push(`createdKeys: ${key}`);
  if (checks.createdThenDeletedKey) {
    const key = checks.createdThenDeletedKey;
    const created = events.some((e) => {
      if (
        e.sessionUpdate !== 'tool_call_update' ||
        e.name !== 'create_entities' ||
        e.status !== 'completed' ||
        typeof e.rawOutput !== 'string'
      )
        return false;
      const result: unknown = JSON.parse(e.rawOutput);
      return (
        object(result) &&
        objects(result.createdEntities).some((item) => item.key === key)
      );
    });
    if (
      !created ||
      beforeDocument.entities.some((e) => e.key === key) ||
      !isDeepStrictEqual(finalDocument, beforeDocument)
    )
      failures.push(`createdThenDeletedKey: ${key}`);
  }
  if (checks.reference) {
    const source = finalDocument.entities.find(
      (e) => e.key === checks.reference?.from,
    );
    const target = finalDocument.entities.find(
      (e) => e.key === checks.reference?.to,
    );
    if (
      !source ||
      !target ||
      !finalDocument.relationships.some(
        (e) =>
          e.kind === 'references' &&
          e.sourceRef === source.id &&
          e.targetRef === target.id,
      )
    )
      failures.push('reference');
  }
  if (checks.capabilityOutput) {
    const { entityKey, attribute, roleKey, operation, output, required } =
      checks.capabilityOutput;
    const role = finalDocument.entities.find((e) => e.key === roleKey);
    const field = finalDocument.entities
      .find((e) => e.key === entityKey)
      ?.attributes?.find((a) => a.name === attribute);
    const source = field?.source;
    if (
      role?.category !== 'role' ||
      !role.capabilities?.some(
        (op) =>
          op.name === operation &&
          op.outputs.some(
            (o) =>
              o.name === output &&
              o.valueType === field?.valueType &&
              (required === undefined || o.required === required),
          ),
      ) ||
      (required !== undefined && field?.required !== required) ||
      field?.keyData !== true ||
      source?.kind !== 'capability-output' ||
      source.roleRef !== role.id ||
      source.operation !== operation ||
      source.output !== output
    )
      failures.push('capabilityOutput');
  }
  if (checks.attributeLabel) {
    const { key, name, label } = checks.attributeLabel;
    if (
      finalDocument.entities
        .find((e) => e.key === key)
        ?.attributes?.find((a) => a.name === name)?.label !== label
    )
      failures.push('attributeLabel');
  }
  if (checks.beforeEmitGuard) {
    const { key, id } = checks.beforeEmitGuard;
    const entity = finalDocument.entities.find((e) => e.key === key);
    const rule = finalDocument.rules.find((r) => r.id === id);
    if (
      !entity ||
      rule?.kind !== 'precondition' ||
      rule.trigger?.event !== 'before_emit' ||
      rule.trigger.subjectRef !== entity.id
    )
      failures.push('beforeEmitGuard');
  }
  if (checks.negativeStoryFork) {
    const { storyId, stepId, workObjectRef, status, code } =
      checks.negativeStoryFork;
    const existing = new Set(beforeDocument.stories.map(({ id }) => id));
    const matchesFork = (fork: unknown) =>
      object(fork) &&
      fork.kind === 'negative' &&
      object(fork.forkedFrom) &&
      fork.forkedFrom.storyId === storyId &&
      fork.forkedFrom.stepId === stepId &&
      objects(fork.steps).some(
        (step) =>
          step.workObjectRef === workObjectRef &&
          step.expectedStatus === status &&
          object(step.expect) &&
          step.expect['$.code'] === code &&
          typeof step.narration === 'string' &&
          step.narration.trim().length > 0,
      );
    const forks = new Set(
      calls.flatMap((call) =>
        call.name === 'fork_story' &&
        completed(call) &&
        object(call.rawInput) &&
        matchesFork(call.rawInput)
          ? [call.rawInput.id]
          : [],
      ),
    );
    if (
      !finalDocument.stories.some(
        (story) =>
          forks.has(story.id) && !existing.has(story.id) && matchesFork(story),
      )
    )
      failures.push('negativeStoryFork');
  }
  if (
    checks.entityNotes &&
    !finalDocument.entities.some(
      (e) =>
        e.key === checks.entityNotes?.key &&
        e.notes === checks.entityNotes.notes,
    )
  )
    failures.push('entityNotes');
  if (calls.length > (checks.maxToolCalls ?? 18))
    failures.push(`maxToolCalls: ${calls.length}`);
  if (!tokens || tokens > (checks.maxTotalTokens ?? 200000))
    failures.push(`maxTotalTokens: ${tokens ?? 'missing'}`);
  return {
    pass: failures.length === 0,
    score: failures.length === 0 ? 1 : 0,
    reason:
      failures.join('; ') ||
      'Native sensors, tool trajectory and budgets passed',
  };
}
