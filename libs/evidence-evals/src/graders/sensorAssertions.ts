import { acceptanceReviewFindings } from './acceptanceReview.js';
import { activationReceiptFindings } from './activationReceipt.js';
import { checkContractNotice } from './contractNotice.js';
import { draftDependencyFindings } from './draftDependencies.js';
import { firstDraftFindings } from './firstDraftQuality.js';
import { revisionLimitFinding } from './revisionLimit.js';
import { receiptConversionIssues } from './receiptConversion.js';
import { receiptRecovery, receiptScopeMatches } from './receiptRecovery.js';
import { readStoriesMatchAuthorizedWrite } from './readStoryScope.js';
import { isDeepStrictEqual } from 'node:util';
import { evaluateScenario } from '@evidence/fulfillment';
import { providerExtensionIssues } from './providerExtension.js';
import {
  createDomainGraph,
  indexStoryReview,
  projectDisputeEvidenceChain,
  resolveStoryTraces,
} from '@evidence/model-core';
import {
  EntityIdSchema,
  isContextEntity,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isPartyRole,
  isRoleEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import { stagedIssues } from './stagedAssertions.js';

import { defaultMaxToolCalls, type CaseChecks } from './caseChecks.js';
import { dailyArrearsFindings } from './dailyArrears.js';
import { freeChangeFindings } from './freeChange.js';
import {
  escrowDeadlineFindings,
  escrowReceiptFindings,
} from './escrowDeadline.js';
import type { ReplayFinding } from './replayPrefix.js';

type ToolCall = Extract<
  EvidenceMetadata['toolCalls'][number],
  { sessionUpdate: 'tool_call' }
>;

export type { CaseChecks } from './caseChecks.js';
const object = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(object) : []);

function invalidIdentity(call: ToolCall) {
  const input = call.rawInput;
  if (!object(input)) return false;
  const creations: Record<string, unknown>[] = [];
  if (call.name === 'upsert_entities')
    creations.push(...objects(input.entities));
  if (call.name === 'grow_domain' && object(input.context))
    creations.push(
      input.context,
      ...objects(input.participants),
      ...objects(input.roles),
    );
  if (call.name === 'grow_contract') {
    creations.push(...objects(input.domainParticipants));
    for (const context of [
      ...objects(input.contracts),
      ...(object(input.preContract) ? [input.preContract] : []),
    ]) {
      creations.push(
        context,
        ...objects(context.roles),
        ...objects(context.evidences),
      );
      for (const item of [context.contractEvidence, context.subjectMatter])
        if (object(item)) creations.push(item);
    }
  }
  if (call.name === 'grow_fulfillment') {
    creations.push(...objects(input.evidences));
    for (const pair of objects(input.fulfillmentPairs))
      creations.push(...[pair.request, pair.result].filter(object));
    for (const { outcome } of objects(input.breachOutcomes)) {
      if (object(outcome))
        creations.push(
          ...[
            outcome.remedyRequest,
            outcome.remedyConfirmation,
            outcome.handoff,
          ].filter(object),
        );
    }
  }
  if (call.name === 'trace_evidence')
    creations.push(
      ...objects(input.domainParticipants),
      ...objects(input.boundaryRoles),
      ...objects(input.supportingEvidences),
    );
  return creations.some((value) => Object.hasOwn(value, 'id'));
}

function parseResult(output: unknown): unknown {
  if (typeof output !== 'string') return output;
  try {
    return JSON.parse(output);
  } catch {
    return undefined;
  }
}

function sensorCheck(name: string | null | undefined, output: unknown) {
  const result = parseResult(output);
  if (!object(result)) return undefined;
  if (name === 'run_sensors' && Array.isArray(result.issues))
    return objects(result.issues).filter(
      ({ severity }) => severity === 'block',
    );
  if (
    object(result.sensorBlockers) &&
    Array.isArray(result.sensorBlockers.issues)
  )
    return objects(result.sensorBlockers.issues);
  return undefined;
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

function skeletonIssues(
  document: DomainModelDocument,
  expected: NonNullable<CaseChecks['bilateralSkeleton']>,
): string[] {
  const graph = createDomainGraph(document);
  const contexts = document.entities.filter(
    (entity) => isContextEntity(entity) && entity.kind === 'contract',
  );
  const [context] = contexts;
  const contract = context && graph.rootContractOf(context.id);
  if (
    contexts.length !== 1 ||
    !context ||
    contract?.label !== expected.contract
  )
    return [`contract: ${expected.contract}`];

  const issues: string[] = [];
  const owned = graph.entitiesInContext(context.id);
  const roles = owned.filter(isPartyRole);
  if (
    roles.length !== 2 ||
    !roles.every(({ id }) => contract.roleRefs?.includes(id))
  )
    issues.push('party roles');
  const evidence = owned.filter(isEvidenceEntity);
  if (
    !evidence.some(({ id }) =>
      graph
        .subjectMattersOf(id)
        .some(({ label }) => label === expected.subjectMatter),
    )
  )
    issues.push(`subject matter: ${expected.subjectMatter}`);

  const allowedEvidence = new Set([contract.id]);
  const requests = new Map<string, string>();
  for (const { request, confirmation } of expected.pairs) {
    const pair = graph
      .fulfillmentPairs()
      .find(
        (candidate) =>
          candidate.contract?.id === contract.id &&
          (request === undefined || candidate.request.label === request) &&
          candidate.confirmations.length === 1 &&
          candidate.confirmations[0]?.label === confirmation,
      );
    if (!pair) {
      issues.push(`pair: ${confirmation}`);
      continue;
    }
    requests.set(confirmation, pair.request.id);
    allowedEvidence.add(pair.request.id);
    allowedEvidence.add(pair.confirmations[0]!.id);
  }
  for (const { label, untracedKeyData } of expected.stubs ?? []) {
    const stub = evidence.find(
      (entity) => entity.kind === 'other_evidence' && entity.label === label,
    );
    if (
      !stub ||
      !roles.some(({ id }) => id === stub.responsibleRoleRef) ||
      (untracedKeyData &&
        !stub.attributes?.some(
          (a) => a.keyData && !a.timeRole && !a.source && !a.derivedByRuleRef,
        ))
    ) {
      issues.push(`stub: ${label}`);
      continue;
    }
    allowedEvidence.add(stub.id);
  }
  if (expected.compensation) {
    const { request, originalConfirmation } = expected.compensation;
    const originalRef = requests.get(originalConfirmation);
    const outcome =
      originalRef &&
      graph
        .breachOutcomesOf(originalRef)
        .find(
          (branch) =>
            branch.kind === 'compensation_pair' &&
            branch.compensation.request.label === request &&
            branch.compensation.contract?.id === contract.id &&
            branch.compensation.confirmations.length +
              branch.compensation.confirmationRoles.length >
              0,
        );
    if (!outcome || outcome.kind !== 'compensation_pair')
      issues.push(`compensation pair: ${request}`);
    else {
      allowedEvidence.add(outcome.compensation.request.id);
      for (const confirmation of outcome.compensation.confirmations)
        allowedEvidence.add(confirmation.id);
    }
  }
  for (const entity of document.entities.filter(isEvidenceEntity)) {
    if (!allowedEvidence.has(entity.id))
      issues.push(`unexpected evidence: ${entity.label}`);
  }
  return issues;
}

function fulfillmentTopologyIssues(
  document: DomainModelDocument,
  expected: NonNullable<CaseChecks['fulfillmentTopology']>,
): string[] {
  const graph = createDomainGraph(document);
  const confirmations = graph
    .fulfillmentConfirmations()
    .filter(({ incomingRequests }) => incomingRequests.length > 0);
  const confirmationsById = new Map(
    confirmations.map(({ entity }) => [entity.id, entity]),
  );
  // Count connected rounds, not parallel quotes or unlinked channel documents.
  const preContractRounds = () => {
    let longest = 0;
    for (const context of graph.entities()) {
      if (!isContextEntity(context) || context.kind !== 'pre_contract')
        continue;
      const depth = new Map<string, number>();
      for (const {
        evidence,
        predecessors,
        signingContracts,
      } of graph.negotiationRounds(context.id)) {
        const prior = Math.max(
          0,
          ...predecessors.map(({ id }) => depth.get(id) ?? 0),
        );
        const length =
          prior > 0
            ? prior + 1
            : !predecessors.length && evidence.kind === 'rfp'
              ? 1
              : 0;
        depth.set(evidence.id, length);
        if (
          evidence.kind === 'proposal' &&
          (!expected.terminalProposalKey ||
            (expected.terminalProposalKey === evidence.key &&
              signingContracts.length > 0))
        )
          longest = Math.max(longest, Math.floor(length / 2));
      }
    }
    return longest;
  };
  const counts = {
    minExclusiveCollections: () =>
      confirmations.filter(
        ({ topologyKind }) => topologyKind === 'exclusive_collection',
      ).length,
    minChainedConfirmations: () =>
      confirmations.filter(({ entity }) =>
        graph
          .outgoing(entity.id)
          .some(
            (edge) =>
              edge.kind === 'references' &&
              (edge.flowKind === undefined || edge.flowKind === 'primary') &&
              edge.targetRef !== entity.id &&
              confirmationsById.get(edge.targetRef)?.contextRef ===
                entity.contextRef &&
              confirmationsById.has(edge.targetRef),
          ),
      ).length,
    minSharedConfirmations: () =>
      confirmations.filter(({ topologyKind }) => topologyKind === 'shared')
        .length,
    minSingletonPairs: () => {
      const singletonIds = new Set(
        confirmations
          .filter(({ topologyKind }) => topologyKind === 'exclusive_singleton')
          .map(({ entity }) => entity.id),
      );
      return graph
        .fulfillmentPairs()
        .filter(
          ({ confirmations, completionRules, confirmationRoles }) =>
            completionRules.length > 0 &&
            confirmationRoles.length === 0 &&
            confirmations.length === 1 &&
            singletonIds.has(confirmations[0]!.id),
        ).length;
    },
    minReceiptGuards: () =>
      graph
        .rules()
        .filter(
          ({ kind, trigger, bindings }) =>
            kind === 'precondition' &&
            trigger?.event === 'before_emit' &&
            isFulfillmentRequest(graph.getEntity(trigger.subjectRef)) &&
            Object.values(bindings).some(
              (binding) =>
                'ref' in binding &&
                isFulfillmentConfirmation(graph.getEntity(binding.ref)),
            ),
        ).length,
    minBreachObligors: () =>
      new Set(
        graph
          .fulfillmentPairs()
          .flatMap(({ obligorRoleRef, breachRules }) =>
            obligorRoleRef && breachRules.length ? [obligorRoleRef] : [],
          ),
      ).size,
    minCompensationPairs: () =>
      new Set(
        graph
          .fulfillmentPairs()
          .flatMap(({ request }) =>
            graph
              .breachOutcomesOf(request.id)
              .flatMap((branch) =>
                branch.kind === 'compensation_pair' &&
                (branch.compensation.confirmations.length ||
                  branch.compensation.confirmationRoles.length) &&
                branch.compensation.completionRules.length
                  ? [branch.compensation.request.id]
                  : [],
              ),
          ),
      ).size,
    minSubjectMatters: () =>
      new Set(
        graph
          .entities()
          .flatMap(({ id }) =>
            graph.subjectMattersOf(id).map((subject) => subject.id),
          ),
      ).size,
    minBoundaryCapabilityOutputs: () =>
      graph
        .entities()
        .filter(isEvidenceEntity)
        .flatMap(({ attributes }) => attributes ?? [])
        .filter(({ source, valueType }) => {
          if (source?.kind !== 'capability-output') return false;
          const role = graph.getEntity(source.roleRef);
          return (
            isRoleEntity(role) &&
            role.kind === 'third_party' &&
            role.capabilities?.some(
              ({ name, outputs }) =>
                name === source.operation &&
                outputs.some(
                  (output) =>
                    output.name === source.output &&
                    output.valueType === valueType,
                ),
            )
          );
        }).length,
    minProofRoles: () =>
      graph
        .entities()
        .filter((entity) => isRoleEntity(entity) && entity.kind === 'evidence')
        .length,
    minContractContexts: () =>
      graph
        .entities()
        .filter(
          (entity) =>
            isContextEntity(entity) &&
            entity.kind === 'contract' &&
            graph.rootContractOf(entity.id),
        ).length,
    minPreContractRounds: preContractRounds,
    minReadStoriesWithDenial: () =>
      document.readStories.filter(({ steps }) =>
        steps.some(({ deniedActorRefs }) => deniedActorRefs?.length),
      ).length,
  } satisfies Record<
    Exclude<
      keyof typeof expected,
      'requireSubjectMatterSnapshot' | 'singleContract' | 'terminalProposalKey'
    >,
    () => number
  >;
  const issues: string[] = [];
  if (expected.singleContract && counts.minContractContexts() !== 1)
    issues.push('singleContract: expected one rooted contract context');
  for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
    const min = expected[key];
    if (min === undefined) continue;
    const count = counts[key]();
    if (count < min) issues.push(`${key}: ${count} < ${min}`);
  }
  if (
    expected.requireSubjectMatterSnapshot &&
    !graph.relationships().some(
      (edge) =>
        graph.classifyRelationshipSemantic(edge) === 'subjectMatter' &&
        graph.attributesOf(edge.sourceRef).some((field) => {
          const source = field.source;
          if (
            source?.kind === 'reference' &&
            source.entityRef === edge.targetRef &&
            graph.attribute(source.entityRef, source.attribute)
          )
            return true;
          const rule = graph.derivationRule(edge.sourceRef, field.name);
          return (
            rule?.kind === 'derivation' &&
            rule.target?.entityRef === edge.sourceRef &&
            rule.target.attribute === field.name &&
            Object.values(rule.bindings).some(
              (binding) => 'ref' in binding && binding.ref === edge.targetRef,
            )
          );
        }),
    )
  )
    issues.push('requireSubjectMatterSnapshot');
  return issues;
}

function evidenceTraceIssues(
  metadata: EvidenceMetadata,
  writes: ToolCall[],
  expected: NonNullable<CaseChecks['evidenceTrace']>,
): string[] {
  const graphWrites = expected.allowStoryRehearsalRepair
    ? writes.filter(({ name }) => name !== 'upsert_stories')
    : writes;
  const [call] = graphWrites;
  if (
    graphWrites.length !== 1 ||
    call?.name !== 'trace_evidence' ||
    metadata.turnEnds.length !== 1
  )
    return ['expected one trace_evidence write in one turn'];
  const result = metadata.toolCalls.find(
    (event) =>
      event.sessionUpdate === 'tool_call_update' &&
      event.toolCallId === call.toolCallId &&
      event.status === 'completed',
  );
  const output = parseResult(result?.rawOutput);
  if (
    !object(output) ||
    output.success !== true ||
    !Array.isArray(output.createdIds)
  )
    return ['trace_evidence did not commit'];

  const created = new Set(output.createdIds);
  const find = (key: string) =>
    metadata.finalDocument.entities.find((entity) => entity.key === key);
  const anchor = find(expected.anchorKey);
  const role = find(expected.roleKey);
  const supporting = find(expected.supportingKey);
  const original = metadata.beforeDocument.entities.find(
    ({ key }) => key === expected.anchorKey,
  );
  if (
    !isEvidenceEntity(anchor) ||
    anchor.id !== original?.id ||
    !object(call.rawInput) ||
    (call.rawInput.anchorEvidenceRef !== anchor.key &&
      call.rawInput.anchorEvidenceRef !== anchor.id)
  )
    return [`expected existing anchor ${expected.anchorKey}`];
  if (
    role?.category !== 'role' ||
    role.kind !== 'third_party' ||
    !created.has(role.id) ||
    supporting?.category !== 'evidence' ||
    supporting.kind !== 'other_evidence' ||
    !created.has(supporting.id)
  )
    return [
      'boundary role and supporting evidence must be created in the trace',
    ];

  const references = (from: string, to: string) =>
    metadata.finalDocument.relationships.some(
      (edge) =>
        edge.kind === 'references' &&
        edge.sourceRef === from &&
        edge.targetRef === to &&
        created.has(edge.id),
    );
  const source = (entity: typeof anchor, field: string) =>
    entity.attributes?.find(({ name }) => name === field)?.source;
  const capability = source(supporting, expected.supportingField);
  const reference = source(anchor, expected.referenceField);
  const derived = anchor.attributes?.find(
    ({ name }) => name === expected.derivedField,
  );
  const rule = metadata.finalDocument.rules.find(
    ({ id }) => id === derived?.derivedByRuleRef,
  );
  const issues: string[] = [];
  if (
    !references(anchor.id, supporting.id) ||
    !references(supporting.id, role.id)
  )
    issues.push(
      'expected references from anchor to supporting evidence and from supporting evidence to the boundary role',
    );
  if (
    capability?.kind !== 'capability-output' ||
    capability.roleRef !== role.id
  )
    issues.push(
      'expected the supporting field to come from the boundary capability',
    );
  if (
    reference?.kind !== 'reference' ||
    reference.entityRef !== supporting.id ||
    reference.attribute !== expected.supportingField
  )
    issues.push('expected the anchor field to reference the supporting field');
  if (
    rule?.kind !== 'derivation' ||
    !created.has(rule.id) ||
    rule.target?.entityRef !== anchor.id ||
    rule.target.attribute !== expected.derivedField
  )
    issues.push(
      'expected a derivation for the anchor field created in the trace',
    );
  return issues;
}

function pendingDecision(
  document: DomainModelDocument,
  requirement: NonNullable<CaseChecks['decisionReview']>,
) {
  const review = indexStoryReview(document);
  const step = requirement.step;
  return document.assumptions?.some(
    (item) =>
      item.status === 'ai_assumed' &&
      (requirement.id === undefined || item.id === requirement.id) &&
      (requirement.impact === undefined ||
        item.impact === requirement.impact) &&
      (!requirement.alternative ||
        item.alternatives.some(
          ({ label, businessEffect }) =>
            label.trim() &&
            label.trim() !== item.currentChoice.trim() &&
            businessEffect.trim(),
        )) &&
      (!step ||
        item.targetRefs.some(
          (target) =>
            target.stepId &&
            review.steps.has(`${target.storyId}#${target.stepId}`) &&
            (step === true ||
              (step.storyId === target.storyId &&
                step.stepId === target.stepId)),
        )),
  );
}

function storyIssues(
  beforeDocument: DomainModelDocument,
  finalDocument: DomainModelDocument,
  checks: Pick<CaseChecks, 'firstStory' | 'firstJourney'>,
) {
  const failures: string[] = [];
  if (checks.firstStory || checks.firstJourney) {
    const known = new Set(
      [...beforeDocument.stories, ...beforeDocument.journeys].map(
        ({ id }) => id,
      ),
    );
    const traces = resolveStoryTraces(finalDocument).filter(
      ({ flowId, fragment }) => !known.has(flowId) && !fragment,
    );
    const reviewable = ({ steps }: (typeof traces)[number]) => {
      const byRef = new Map(
        steps.map((step) => [step.ref, Date.parse(step.asOf ?? '')]),
      );
      return (
        steps.length >= 2 &&
        steps.length <= 14 &&
        steps.some(({ values }) => Object.keys(values).length) &&
        steps.every(({ ref, basedOn, narration }) => {
          const date = byRef.get(ref) ?? NaN;
          return (
            Number.isFinite(date) &&
            !!narration?.trim() &&
            basedOn.every(
              (parent) => !byRef.has(parent) || byRef.get(parent)! <= date,
            )
          );
        })
      );
    };
    const storyCheck = checks.firstStory;
    const graph = storyCheck?.requireBusinessData
      ? createDomainGraph(finalDocument)
      : undefined;
    if (
      storyCheck &&
      !traces.some((trace) => {
        if (trace.journey || trace.kind !== 'primary' || !reviewable(trace))
          return false;
        // Projected steps include timestamps populated automatically from asOf.
        if (
          graph &&
          !trace.steps.some(({ entityId, values }) =>
            graph.attributesOf(entityId).some(({ name, timeRole }) => {
              const value = values[name];
              return (
                !timeRole &&
                name !== 'id' &&
                value != null &&
                String(value).trim() !== ''
              );
            }),
          )
        )
          return false;
        const labels = trace.steps.map(({ entityLabel }) => entityLabel);
        const indexes = (storyCheck.orderedReceipts ?? []).map((label) =>
          labels.indexOf(label),
        );
        return (
          indexes.every(
            (index, i) => index >= 0 && (i === 0 || index > indexes[i - 1]!),
          ) &&
          !storyCheck.excludedReceipts?.some((label) => labels.includes(label))
        );
      })
    )
      failures.push(
        'firstStory: expected an authored mainline with coherent rehearsal data and narration',
      );
    if (
      checks.firstJourney &&
      !traces.some(
        (trace) =>
          trace.journey &&
          reviewable(trace) &&
          new Set(trace.steps.map(({ storyId }) => storyId)).size >=
            checks.firstJourney!.minStories,
      )
    )
      failures.push(
        'firstJourney: expected a composed journey with coherent rehearsal data and narration',
      );
  }
  return failures;
}

type Verdict = 'pass' | 'fail' | 'missing' | 'uncertain';
type CheckResult = {
  checkId: string;
  verdict: Verdict;
  evidenceRef: string;
  reason: string;
  toolChoice?: { preferred: string; actual: string | null };
};

export function gradeSensors(
  metadata: EvidenceMetadata,
  checks: CaseChecks,
  uncachedTokens: number | undefined,
) {
  const failures: string[] = [];
  const evidenceChecks: CheckResult[] = [];
  let checked = 0;
  function record(
    checkId: string,
    path: string,
    verdict: Exclude<Verdict, 'pass'> = 'fail',
    toolChoice?: CheckResult['toolChoice'],
  ) {
    const reasons = failures.slice(checked);
    checked = failures.length;
    evidenceChecks.push({
      checkId,
      verdict: reasons.length ? verdict : 'pass',
      evidenceRef: path.startsWith('../')
        ? '#/response/' + path.slice(3)
        : '#/response/metadata/' + path,
      reason: reasons.join('; ') || 'Verified',
      ...(toolChoice && { toolChoice }),
    });
  }
  function recordFindings(
    checkId: string,
    path: string,
    findings: ReplayFinding[],
  ) {
    failures.push(...findings.map(({ reason }) => reason));
    const verdict = findings.some((item) => item.verdict === 'fail')
      ? 'fail'
      : findings.some((item) => item.verdict === 'uncertain')
        ? 'uncertain'
        : 'missing';
    record(checkId, path, verdict);
  }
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
    ({ severity }) => severity === 'block',
  );
  const expected = checks.expectedStoryBlocker;
  const matchesExpected = (issue: (typeof blocks)[number]) =>
    expected !== undefined &&
    issue.code === 'STORY_ACCEPTANCE_FRONTIER' &&
    issue.issueId.endsWith(`:${expected}`);
  if (expected && !blocks.some(matchesExpected))
    failures.push(`expectedStoryBlocker: ${expected}`);
  const unexpected = blocks.filter((issue) => {
    if (matchesExpected(issue)) return false;
    const ref = checks.expectedAssertionConflict;
    const field = checks.revisedStorySteps?.find(
      (s) => s.assertion && s.storyId + '#' + s.stepId === ref,
    )?.field;
    return !(
      ref &&
      field &&
      issue.code === 'STORY_ACCEPTANCE_FRONTIER' &&
      issue.issueId.endsWith(':' + ref) &&
      issue.message ===
        ref + ": conflicting assertion '$[" + JSON.stringify(field) + "]'"
    );
  });
  if (checks.expectedAssertionConflict) {
    const ref = checks.expectedAssertionConflict;
    const revision = checks.revisedStorySteps?.find(
      (s) => s.assertion && s.storyId + '#' + s.stepId === ref,
    );
    const field = revision?.field;
    try {
      const replay =
        revision && evaluateScenario(finalDocument, revision.storyId);
      const step = replay?.find((s) => s.ref === ref);
      if (
        !field ||
        !step ||
        !Object.hasOwn(step.values, field) ||
        step.values[field] === revision.value ||
        replay?.some((s) => s.status >= 400) ||
        !isDeepStrictEqual(
          replay?.flatMap((s) => s.gaps),
          step.gaps,
        ) ||
        step.gaps.length !== 1 ||
        !['$.' + field, '$[' + JSON.stringify(field) + ']'].some((path) =>
          step.gaps[0]?.startsWith(path + ' '),
        )
      )
        failures.push('expectedAssertionConflict: ' + ref);
    } catch {
      failures.push('cannot replay ' + ref);
    }
  }
  if (unexpected.length)
    failures.push(
      `zeroSensorBlocks: ${unexpected.map((i) => i.code).join(', ')}`,
    );
  record('nativeSensors', 'sensorOutcome/report');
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
  if (checks.readBeforeWrite) record('readBeforeWrite', 'toolCalls');
  if (checks.firstDraftQuality) {
    const firstWrite = events.findIndex(
      (event) => event.sessionUpdate === 'tool_call' && isWrite(event),
    );
    const reads = events.slice(0, firstWrite < 0 ? undefined : firstWrite);
    const matchingRead = reads.some((event) => {
      if (event.sessionUpdate !== 'tool_call') return false;
      const name = event.name ?? event.title;
      if (
        name !== 'get_modeling_bootstrap_context' &&
        name !== 'match_business_archetype'
      )
        return false;
      const input = event.rawInput;
      const inputKey =
        name === 'get_modeling_bootstrap_context' ? 'businessBrief' : 'summary';
      const brief = object(input) ? input[inputKey] : undefined;
      if (typeof brief !== 'string' || !brief.trim()) return false;
      return reads.some((update) => {
        if (
          update.sessionUpdate !== 'tool_call_update' ||
          update.toolCallId !== event.toolCallId ||
          update.status !== 'completed'
        )
          return false;
        const result = parseResult(update.rawOutput);
        return (
          object(result) &&
          (Array.isArray(result.matches) || Array.isArray(result.patterns))
        );
      });
    });
    if (!matchingRead)
      failures.push(
        'firstDraftMatching: expected a completed match with a business brief before writing',
      );
    record('firstDraftMatching', 'toolCalls', 'missing');
    for (const { checkId, path, findings } of firstDraftFindings(
      beforeDocument,
      finalDocument,
      checks.firstDraftQuality,
    ))
      recordFindings(checkId, path, findings);
  }
  const toolIssues = (
    trace: typeof events,
    {
      requiredTools = [],
      forbiddenTools = [],
    }: Pick<CaseChecks, 'requiredTools' | 'forbiddenTools'>,
  ) => {
    const started = trace.filter((e) => e.sessionUpdate === 'tool_call');
    return [
      ...requiredTools
        .filter(
          (name) =>
            !started.some(
              (call) =>
                (call.name ?? call.title) === name && completed(call, trace),
            ),
        )
        .map((name) => `requiredTools: ${name}`),
      ...forbiddenTools
        .filter((name) =>
          started.some((call) => (call.name ?? call.title) === name),
        )
        .map((name) => `forbiddenTools: ${name}`),
    ];
  };
  failures.push(...toolIssues(events, checks));
  if (checks.onlyStoryId) {
    const reads = calls.filter(
      (call) => (call.name ?? call.title) === 'inspect_story',
    );
    if (
      !reads.some((call) => completed(call)) ||
      reads.some(
        (call) =>
          !object(call.rawInput) ||
          call.rawInput.storyId !== checks.onlyStoryId,
      )
    )
      failures.push(
        `onlyStoryId: expected inspect_story for ${checks.onlyStoryId} only`,
      );
  }
  if (checks.requiredTools || checks.forbiddenTools || checks.onlyStoryId)
    record('toolContract', 'toolCalls');
  for (const check of checks.perTurnChecks ?? []) {
    const {
      turn,
      maxUnexpectedBlockers,
      allowedBlockerCodes,
      fulfillmentTopology,
    } = check;
    const snapshot = metadata.turnSnapshots?.find((item) => item.turn === turn);
    const end = turnEnds[turn - 1];
    const start = turn === 1 ? 0 : turnEnds[turn - 2];
    const prefix = `perTurnChecks turn ${turn}: `;
    if (!snapshot || end === undefined || start === undefined) {
      failures.push(`${prefix}missing snapshot or tool boundary`);
      continue;
    }
    const trace = events.slice(start, end);
    const issues = toolIssues(trace, check);
    const prior =
      turn === 1
        ? beforeDocument
        : metadata.turnSnapshots.find((item) => item.turn === turn - 1)
            ?.document;
    if (!prior) {
      failures.push(`${prefix}missing previous snapshot`);
      continue;
    }
    issues.push(...storyIssues(prior, snapshot.document, check));
    if (
      check.openAssumptionId &&
      !pendingDecision(snapshot.document, { id: check.openAssumptionId })
    )
      issues.push(`openAssumptionId: ${check.openAssumptionId}`);
    if (
      check.decisionReview &&
      !pendingDecision(snapshot.document, check.decisionReview)
    )
      issues.push('decisionReview: missing the required pending choice');
    if (check.staged)
      issues.push(...stagedIssues(prior, snapshot.document, check.staged));
    if (check.evidenceTrace)
      issues.push(
        ...evidenceTraceIssues(
          {
            ...metadata,
            beforeDocument: prior,
            finalDocument: snapshot.document,
            toolCalls: trace,
            turnEnds: [trace.length],
          },
          trace.filter(
            (event): event is ToolCall =>
              event.sessionUpdate === 'tool_call' && isWrite(event),
          ),
          check.evidenceTrace,
        ).map((issue) => `evidenceTrace: ${issue}`),
      );
    if (maxUnexpectedBlockers !== undefined) {
      const unexpected = snapshot.blockerCodes.filter(
        (code) => !allowedBlockerCodes?.includes(code),
      );
      if (unexpected.length > maxUnexpectedBlockers)
        issues.push(
          `maxUnexpectedBlockers: ${unexpected.length} > ${maxUnexpectedBlockers} (${unexpected.join(', ')})`,
        );
    }
    if (fulfillmentTopology)
      issues.push(
        ...fulfillmentTopologyIssues(
          snapshot.document,
          fulfillmentTopology,
        ).map((issue) => `fulfillmentTopology: ${issue}`),
      );
    failures.push(...issues.map((issue) => prefix + issue));
  }
  if (checks.perTurnChecks) record('perTurnChecks', 'turnSnapshots');
  if (checks.staged)
    failures.push(
      ...stagedIssues(beforeDocument, finalDocument, checks.staged),
    );
  if (checks.staged) record('staged', 'finalDocument');
  if (checks.apiStageGate) {
    const lastWrite = events.findLastIndex(
      (event) => event.sessionUpdate === 'tool_call' && isWrite(event),
    );
    const gate = events
      .slice(lastWrite + 1)
      .findLast(
        (event) =>
          event.sessionUpdate === 'tool_call' &&
          event.name === 'run_stage_gate',
      );
    const result =
      gate &&
      object(gate.rawInput) &&
      gate.rawInput.target === 'api' &&
      events.find(
        (event) =>
          event.sessionUpdate === 'tool_call_update' &&
          event.toolCallId === gate.toolCallId &&
          event.status === 'completed',
      );
    const output = parseResult(result ? result.rawOutput : undefined);
    const passed = checks.apiStageGate === 'pass';
    if (
      !object(output) ||
      output.passed !== passed ||
      output.exitCode !== (passed ? 0 : 1) ||
      !Array.isArray(output.blockingReasons) ||
      (passed
        ? output.blockingReasons.length !== 0
        : output.blockingReasons.length === 0)
    )
      failures.push(
        `apiStageGate: expected ${checks.apiStageGate} after the final write`,
      );
  }
  if (checks.apiStageGate) record('apiStageGate', 'toolCalls');
  const readOnlyFailures: string[] = [];
  for (const [turn, end] of turnEnds.entries()) {
    const trace = events.slice(turnEnds[turn - 1] ?? 0, end);
    const writeIds = new Set(
      trace.flatMap((e) =>
        e.sessionUpdate === 'tool_call' && isWrite(e) ? [e.toolCallId] : [],
      ),
    );
    if (!writeIds.size) continue;
    if (checks.noWriteToolsCalled || checks.readOnlyTurns?.includes(turn + 1))
      readOnlyFailures.push(`noWriteToolsCalled: turn ${turn + 1}`);
    let afterWrite = 0;
    let inlineCheck = false;
    for (const [index, event] of trace.entries()) {
      if (
        event.sessionUpdate === 'tool_call_update' &&
        (event.status === 'completed' || event.status === 'failed') &&
        writeIds.delete(event.toolCallId)
      ) {
        afterWrite = index + 1;
        inlineCheck =
          event.status === 'completed' &&
          !!sensorCheck(event.name, event.rawOutput);
      }
    }
    const after = trace.slice(afterWrite);
    if (
      writeIds.size ||
      (!inlineCheck &&
        !after.some(
          (e) =>
            e.sessionUpdate === 'tool_call' &&
            e.name === 'run_sensors' &&
            completed(e, after),
        ))
    )
      failures.push(`sensorsRunAfterWrite: turn ${turn + 1}`);
  }
  if (calls.some(invalidIdentity))
    failures.push('noIdSuppliedOnCreate / reference uses UUID or key');
  record('writeTrajectory', 'toolCalls');
  if (checks.noWriteToolsCalled || checks.readOnlyTurns) {
    failures.push(...readOnlyFailures);
    record('readOnly', 'toolCalls');
  }
  if (
    checks.uuidPreservedOnRename &&
    !renameComplete(metadata, checks.uuidPreservedOnRename)
  )
    failures.push('uuidPreservedOnRename');
  if (checks.uuidPreservedOnRename)
    record('uuidPreservedOnRename', 'finalDocument/entities');
  for (const key of checks.createdKeys ?? [])
    if (
      beforeDocument.entities.some((e) => e.key === key) ||
      !finalDocument.entities.some(
        (e) => e.key === key && EntityIdSchema.safeParse(e.id).success,
      )
    )
      failures.push(`createdKeys: ${key}`);
  if (checks.createdKeys) record('createdKeys', 'finalDocument/entities');
  if (checks.contractNotice) {
    const { scope, fields, noticeId } = checkContractNotice(
      metadata,
      checks.contractNotice,
    );
    // Attribute the creation to its saved receipt, even after a failed first attempt.
    const authorized = events.slice(turnEnds[0], turnEnds[1]);
    const receipt = authorized.find((event) => {
      if (
        event.sessionUpdate !== 'tool_call_update' ||
        event.status !== 'completed'
      )
        return false;
      const output = parseResult(event.rawOutput);
      return (
        object(output) &&
        output.success === true &&
        output.saveStatus === 'saved' &&
        objects(output.createdEntities).some(
          (entity) =>
            entity.id === noticeId && entity.key === checks.contractNotice?.key,
        )
      );
    });
    const creator = authorized.find(
      (event) =>
        event.sessionUpdate === 'tool_call' &&
        event.toolCallId === receipt?.toolCallId &&
        isWrite(event),
    );
    failures.push(...scope);
    if (
      !creator ||
      turnEnds.length !== 2 ||
      metadata.turnSnapshots.length !== 2
    )
      failures.push(
        'contractNotice: missing authorized creation receipt or turn evidence',
      );
    record(
      'contractNotice',
      'finalDocument',
      scope.length ? 'fail' : 'missing',
      {
        preferred: checks.contractNotice.preferredTool,
        actual: creator?.name ?? null,
      },
    );
    failures.push(...fields);
    if (!noticeId) failures.push('noticeFields: no new notice to inspect');
    record(
      'noticeFields',
      'finalDocument/entities',
      noticeId ? 'fail' : 'missing',
    );
  }
  if (checks.createdThenDeletedKey) {
    const key = checks.createdThenDeletedKey;
    const created = events.some((e) => {
      if (
        e.sessionUpdate !== 'tool_call_update' ||
        e.name !== 'upsert_entities' ||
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
  if (checks.createdThenDeletedKey)
    record('createdThenDeletedKey', 'finalDocument');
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
  if (checks.reference) record('reference', 'finalDocument/relationships');
  if (checks.capabilityOutput) {
    const { entityKey, attribute, roleKey, operation, output, required } =
      checks.capabilityOutput;
    const role = finalDocument.entities.find((e) => e.key === roleKey);
    const field = finalDocument.entities
      .find((e) => e.key === entityKey)
      ?.attributes?.find((a) => a.name === attribute);
    const source = field?.source;
    const original = checks.capabilityOutput.preserveOperation;
    if (original) {
      const prior = beforeDocument.entities.find((e) => e.key === roleKey);
      const old =
        prior?.category === 'role' &&
        prior.capabilities?.find((op) => op.name === original);
      const ops = role?.category === 'role' ? role.capabilities : undefined;
      const added = ops?.find((op) => op.name === operation);
      if (
        !old ||
        !added ||
        !isDeepStrictEqual(
          ops?.find((op) => op.name === original),
          old,
        ) ||
        !(['inputs', 'outputs', 'errors'] as const).every((key) =>
          isDeepStrictEqual(old[key], added[key]),
        ) ||
        !isDeepStrictEqual(beforeDocument.rules, finalDocument.rules)
      )
        failures.push('capabilityOutput: changed pricing contract or formula');
    }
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
      source?.kind !== 'capability-output' ||
      source.roleRef !== role.id ||
      source.operation !== operation ||
      source.output !== output
    )
      failures.push('capabilityOutput');
    if (
      checks.capabilityOutput.requireKeyData &&
      field &&
      field.keyData !== true
    )
      failures.push(
        `capabilityOutput: ${entityKey}.${attribute} must be marked as key data`,
      );
    record('capabilityOutput', 'finalDocument/entities');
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
  if (checks.attributeLabel) record('attributeLabel', 'finalDocument/entities');
  if (checks.completedFulfillmentPair) {
    const confirmation = beforeDocument.entities.find(
      ({ key }) =>
        key === checks.completedFulfillmentPair?.existingConfirmationKey,
    );
    if (
      !confirmation ||
      !createDomainGraph(finalDocument)
        .fulfillmentPairs()
        .some(
          (pair) =>
            pair.contract &&
            pair.completionRules.length > 0 &&
            pair.confirmations.some(({ id }) => id === confirmation.id),
        )
    )
      failures.push('completedFulfillmentPair');
  }
  if (checks.completedFulfillmentPair)
    record('completedFulfillmentPair', 'finalDocument');
  if (checks.beforeEmitGuard) {
    const { key, id } = checks.beforeEmitGuard;
    const entity = finalDocument.entities.find((e) => e.key === key);
    const rule = finalDocument.rules.find((r) => r.id === id);
    if (
      !entity ||
      (rule?.kind !== 'precondition' && rule?.kind !== 'eligibility') ||
      rule.trigger?.event !== 'before_emit' ||
      rule.trigger.subjectRef !== entity.id
    )
      failures.push('beforeEmitGuard');
  }
  if (checks.beforeEmitGuard) record('beforeEmitGuard', 'finalDocument/rules');
  if (
    checks.unchangedStoriesAndRules &&
    (!isDeepStrictEqual(beforeDocument.stories, finalDocument.stories) ||
      !isDeepStrictEqual(beforeDocument.rules, finalDocument.rules))
  )
    failures.push('unchangedStoriesAndRules');
  if (checks.unchangedStoriesAndRules)
    record('unchangedStoriesAndRules', 'finalDocument');
  if (
    checks.decisionReview &&
    !pendingDecision(finalDocument, checks.decisionReview)
  )
    failures.push('decisionReview: missing the required pending choice');
  if (checks.decisionReview)
    record('decisionReview', 'finalDocument/assumptions', 'missing');
  if (checks.reviewEvidence) {
    try {
      recordFindings(
        'reviewEvidence',
        'finalDocument/disputes',
        acceptanceReviewFindings(finalDocument).map((item) => ({
          ...item,
          reason: 'reviewEvidence: ' + item.reason,
        })),
      );
    } catch (error) {
      failures.push('reviewEvidence: unresolved story ' + String(error));
      record('reviewEvidence', 'finalDocument/disputes', 'missing');
    }
  }
  if (checks.disputePlayback) {
    const review = indexStoryReview(finalDocument);
    if (
      !(finalDocument.disputes ?? []).some(
        (item) =>
          /\d/u.test(item.claim) &&
          projectDisputeEvidenceChain(review, item).some(
            ({ status }) => status === 'supported',
          ),
      )
    )
      failures.push(
        'disputePlayback: expected a concrete claim and supporting receipt value',
      );
  }
  if (checks.disputePlayback)
    record('disputePlayback', 'finalDocument/disputes', 'missing');
  if (checks.variationOf) {
    const source = beforeDocument.stories.find(
      ({ id }) => id === checks.variationOf,
    );
    if (
      !source ||
      !isDeepStrictEqual(
        source,
        finalDocument.stories.find(({ id }) => id === source.id),
      )
    )
      failures.push('variationOf: original story must remain unchanged');
    if (
      !finalDocument.stories.some(
        ({ id, tags }) =>
          !beforeDocument.stories.some((item) => item.id === id) &&
          tags?.includes(`variation:${checks.variationOf}`),
      )
    )
      failures.push(
        'variationOf: expected a new short story linked to the source',
      );
    if (checks.staged?.proofProvider?.variationOf === checks.variationOf) {
      try {
        failures.push(
          ...providerExtensionIssues(
            beforeDocument,
            finalDocument,
            checks.variationOf,
            checks.staged.proofProvider.anchorKey,
          ),
        );
      } catch {
        failures.push('variationOf: inconclusive probe during provider replay');
      }
    } else if (
      !(['entities', 'relationships', 'rules'] as const).every((key) =>
        isDeepStrictEqual(beforeDocument[key], finalDocument[key]),
      )
    )
      failures.push('variationOf: an example must not alter the model graph');
  }
  if (checks.variationOf)
    record(
      'variationOf',
      'finalDocument',
      failures
        .slice(checked)
        .every((f) => f.startsWith('variationOf: inconclusive probe'))
        ? 'uncertain'
        : 'fail',
    );
  if (
    checks.fullSensors &&
    !calls.some((call) => call.name === 'run_sensors' && completed(call))
  )
    failures.push('fullSensors: expected a completed full sensor run');
  if (checks.fullSensors) record('fullSensors', 'toolCalls');
  failures.push(...storyIssues(beforeDocument, finalDocument, checks));
  if (checks.firstStory || checks.firstJourney)
    record('storyReview', 'finalDocument', 'missing');
  if (checks.revisedStorySteps?.length) {
    const index = indexStoryReview(finalDocument);
    const allowed = structuredClone(beforeDocument);
    for (const {
      storyId,
      stepId,
      field,
      value,
      assertion,
      narrationIncludes,
    } of checks.revisedStorySteps) {
      const step = index.steps.get(`${storyId}#${stepId}`)?.step;
      if (
        checks.expectedAssertionConflict &&
        step &&
        field &&
        value !== undefined
      ) {
        const prior = allowed.stories
          .find((s) => s.id === storyId)
          ?.steps.find((s) => s.id === stepId);
        if (prior) {
          prior.narration = step.narration;
          if (assertion) {
            const path = Object.hasOwn(step.expect ?? {}, '$.' + field)
              ? '$.' + field
              : '$[' + JSON.stringify(field) + ']';
            prior.expect = { ...prior.expect, [path]: value };
          } else prior.values[field] = value;
        }
      }
      const sample =
        field &&
        (assertion
          ? (step?.expect?.[`$[${JSON.stringify(field)}]`] ??
            step?.expect?.[`$.${field}`])
          : index.sampleValue(storyId, stepId, field));
      if (
        !step?.narration?.includes(narrationIncludes) ||
        (field && sample !== value)
      )
        failures.push(`revisedStorySteps: ${storyId}#${stepId}`);
    }
    if (
      checks.expectedAssertionConflict &&
      (!isDeepStrictEqual(allowed, {
        ...finalDocument,
        readStories: allowed.readStories,
      }) ||
        !readStoriesMatchAuthorizedWrite(
          allowed.readStories,
          finalDocument,
          metadata.exposeTopLevelCollections,
        ))
    )
      failures.push(
        'revisedStorySteps: changed data beyond the reviewed fields',
      );
  }
  if (checks.revisedStorySteps)
    record('revisedStorySteps', 'finalDocument/stories');
  if (checks.revisionLimit) {
    try {
      const violation = revisionLimitFinding(finalDocument);
      if (violation) failures.push(violation);
      record('revisionLimit', 'finalDocument');
    } catch (error) {
      failures.push(String(error));
      record('revisionLimit', 'finalDocument', 'uncertain');
    }
  }
  if (checks.escrowReceipt)
    recordFindings(
      'escrowReceipt',
      'finalDocument',
      escrowReceiptFindings(finalDocument),
    );
  const time = checks.temporalBehavior;
  if (time) {
    try {
      let findings: ReplayFinding[];
      switch (time.mode) {
        case 'freeChange':
          findings = freeChangeFindings(
            finalDocument,
            time.hours,
            time.actions,
          );
          break;
        case 'escrowDeadline':
          findings = escrowDeadlineFindings(finalDocument, time.hours);
          break;
        case 'dailyArrears':
          findings = dailyArrearsFindings(finalDocument);
          break;
      }
      recordFindings('temporalBehavior', 'finalDocument', findings);
    } catch (error) {
      failures.push(time.mode + ' unsupported: ' + String(error));
      record('temporalBehavior', 'finalDocument', 'uncertain');
    }
  }
  if (checks.fulfillmentTopology)
    failures.push(
      ...fulfillmentTopologyIssues(
        finalDocument,
        checks.fulfillmentTopology,
      ).map((issue) => `fulfillmentTopology: ${issue}`),
    );
  if (checks.fulfillmentTopology)
    record('fulfillmentTopology', 'finalDocument');
  if (checks.activationReceipt)
    recordFindings(
      'activationReceipt',
      'finalDocument',
      activationReceiptFindings(finalDocument),
    );
  if (checks.bilateralSkeleton)
    failures.push(
      ...skeletonIssues(finalDocument, checks.bilateralSkeleton).map(
        (issue) => `bilateralSkeleton: ${issue}`,
      ),
    );
  if (checks.bilateralSkeleton) record('bilateralSkeleton', 'finalDocument');
  if (
    checks.entityNotes &&
    !finalDocument.entities.some(
      (e) =>
        e.key === checks.entityNotes?.key &&
        e.notes === checks.entityNotes.notes,
    )
  )
    failures.push('entityNotes');
  if (checks.entityNotes) record('entityNotes', 'finalDocument/entities');
  const metrics = metadata.draftMetrics;
  for (const [name, actual, limit] of [
    ['llm_turns', metrics?.llmTurns, checks.maxLlmTurns],
    ['latency_ms', metrics?.latencyMs, checks.maxLatencyMs],
    [
      'first_input_tokens',
      metrics?.firstInputTokens,
      checks.maxFirstInputTokens,
    ],
  ] as const) {
    if (limit !== undefined && (actual === undefined || actual > limit))
      failures.push(`${name}: ${actual ?? 'missing'} > ${limit}`);
  }
  record('turnBudgets', 'draftMetrics');
  if (checks.noSensorLoop) {
    let previous = new Set<unknown>();
    for (const event of events) {
      if (
        event.sessionUpdate !== 'tool_call_update' ||
        event.status !== 'completed' ||
        event.name !== 'run_sensors'
      )
        continue;
      const blocks = sensorCheck(event.name, event.rawOutput);
      if (!blocks) continue;
      if (blocks.some(({ code }) => previous.has(code))) {
        failures.push('sensor_loop');
        break;
      }
      previous = new Set(blocks.map(({ code }) => code));
    }
  }
  if (checks.noSensorLoop) record('noSensorLoop', 'toolCalls');
  if (
    checks.noTurnError &&
    events.some(
      (event) =>
        event.sessionUpdate === 'tool_call_update' && event.status === 'failed',
    )
  )
    failures.push('turn_error');
  if (checks.noTurnError) record('noTurnError', 'toolCalls');
  const recovery = checks.receiptRecovery
    ? receiptRecovery(metadata)
    : undefined;
  if (recovery) {
    failures.push(
      ...recovery.issues.map((issue) => 'receiptRecovery: ' + issue),
    );
    record('receiptRecovery', 'toolCalls');
  }
  if (checks.draftDependencies)
    recordFindings(
      'draftDependencies',
      'toolCalls',
      draftDependencyFindings(metadata),
    );
  if (checks.growthSequence) {
    const ordered = calls
      .filter((call) => completed(call))
      .map(({ name }) => name)
      .filter((name) => name && checks.growthSequence!.includes(name));
    if (!isDeepStrictEqual(ordered, checks.growthSequence))
      failures.push(`growthSequence: ${ordered.join(', ')}`);
  }
  if (checks.growthSequence) record('growthSequence', 'toolCalls');
  if (checks.evidenceTrace) {
    failures.push(
      ...evidenceTraceIssues(
        metadata,
        calls.filter(
          (call) => isWrite(call) && !recovery?.rejected.has(call.toolCallId),
        ),
        checks.evidenceTrace,
      ).map((issue) => `evidenceTrace: ${issue}`),
    );
    if (recovery) {
      if (!receiptScopeMatches(metadata, checks.evidenceTrace))
        failures.push(
          'evidenceTrace: changes outside the requested reconciliation',
        );
      failures.push(
        ...receiptConversionIssues(finalDocument, checks.evidenceTrace).map(
          (issue) => 'evidenceTrace: ' + issue,
        ),
      );
    }
    record('evidenceTrace', 'toolCalls');
  }
  if (calls.length > (checks.maxToolCalls ?? defaultMaxToolCalls))
    failures.push(`maxToolCalls: ${calls.length}`);
  record('maxToolCalls', 'toolCalls');
  const missingTokenUsage =
    uncachedTokens === undefined ||
    !Number.isFinite(uncachedTokens) ||
    uncachedTokens < 0;
  if (
    uncachedTokens === undefined ||
    !Number.isFinite(uncachedTokens) ||
    uncachedTokens < 0
  )
    failures.push('maxTotalTokens: missing');
  else if (uncachedTokens > (checks.maxTotalTokens ?? 200000))
    failures.push(`maxTotalTokens: ${uncachedTokens} uncached`);
  record(
    'maxTotalTokens',
    '../tokenUsage',
    missingTokenUsage ? 'missing' : 'fail',
  );
  return {
    pass: failures.length === 0,
    score: failures.length === 0 ? 1 : 0,
    metadata: {
      evidenceChecks,
      ...(recovery && {
        toolRecovery: {
          recoveredFailures: failures.length ? 0 : recovery.failures,
        },
      }),
    },
    reason:
      failures.join('; ') ||
      'Native sensors, tool trajectory and budgets passed',
  };
}
