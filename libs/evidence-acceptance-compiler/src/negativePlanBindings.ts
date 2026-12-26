import {
  DYNAMIC_PROBLEM_CONTRACTS,
  ownershipRejectionContract,
  type ProblemResponse,
} from '@evidence/delivery-contracts';
import {
  equalJsonData,
  escapeJsonPointerSegment,
  ruleRejectionContract,
} from '@evidence/schema';
import { derivedNegativeContract } from './negativeContracts.js';
import type {
  AcceptancePlan,
  AcceptancePlanFlow,
  AcceptancePlanStep,
} from './acceptancePlanSchema.js';
import type { AcceptanceStepOrigin } from './types.js';

export function sameAuthor(
  left: AcceptanceStepOrigin,
  right: AcceptanceStepOrigin,
): boolean {
  const { purpose: _left, ...source } = left;
  const { purpose: _right, ...target } = right;
  return equalJsonData(source, target);
}

export function matchesNegativeExecution(
  flow: AcceptancePlanFlow,
  sourceFlow: AcceptancePlanFlow,
  source: AcceptancePlanStep,
  step: AcceptancePlanStep,
  { acceptance, auth }: AcceptancePlan['data']['execution'],
): boolean {
  const rule = flow.derivation?.rule;
  if (flow.steps.at(-1) !== step) return false;
  // Aggregate discovery and journey prerequisite commands are added after the
  // negative branches are compiled. Match the original executable prefix.
  let start = 0;
  if (source.provenance.journeyId !== undefined) {
    while (
      sourceFlow.steps[start]?.provenance.kind === 'aggregate' &&
      sourceFlow.dependsOnFlows.includes(
        sourceFlow.steps[start]!.provenance.storyId,
      )
    )
      start++;
  }
  const sourceIndex = sourceFlow.steps.indexOf(source);
  let end = start + flow.steps.length - 1;
  const discovery = flow.steps.at(-2);
  if (
    discovery?.occurrenceId === `${step.occurrenceId}-discover` &&
    discovery.provenance.purpose === 'discovery' &&
    discovery.route.method === 'GET' &&
    discovery.actingRoleRef === step.actingRoleRef &&
    (rule === 'auth.forbidden_role' || rule === 'auth.foreign_instance')
  )
    end--;
  const authoredDiscovery = sourceFlow.steps[sourceIndex - 1];
  const beforeIndex =
    source.stepKind === 'domain_write' &&
    authoredDiscovery?.provenance.purpose === 'discovery' &&
    authoredDiscovery.occurrenceId === `${source.occurrenceId}-discover`
      ? sourceIndex - 1
      : sourceIndex;
  const throughSource = end === sourceIndex + 1;
  const beforeSource = end === beforeIndex;
  const sameRoute = step.route.id === source.route.id;
  const followLocation =
    step.route.method === 'GET' &&
    step.navigation.kind === 'follow-location' &&
    step.navigation.fromStepRef === source.occurrenceId;
  const sameInputs = () => equalJsonData(step.inputs, source.inputs);
  const hasProblem = (problem: ProblemResponse | undefined) =>
    problem !== undefined &&
    step.status === problem.status &&
    step.assertions['$.status'] === problem.status &&
    step.assertions['$.code'] === problem.code;
  const matchesActorSlot =
    rule === 'auth.foreign_instance'
      ? source.actorSlot !== 'foreign' && step.actorSlot === 'foreign'
      : (step.actorSlot ?? 'primary') === (source.actorSlot ?? 'primary');
  if (
    (step.idempotencyMode === 'replay') !== (rule === 'idempotency.replay') ||
    (step.idempotencyMode === 'conflict') !==
      (rule === 'idempotency.conflict') ||
    Boolean(step.conditionalGet) !== (rule === 'cache.conditional_get') ||
    Boolean(step.raceCount) !== (rule === 'concurrency.singleton_race') ||
    Boolean(step.expectedAllow) !== (rule === 'method.notAllowed') ||
    !matchesActorSlot ||
    (Boolean(step.omitAuth) && step.route.requiresAuth !== false) !==
      (rule === 'auth.unauthenticated') ||
    (step.staleIfMatch && rule !== 'request.preconditionFailed')
  )
    return false;

  // A replay can add capture aliases and omit poll results whose confirmation
  // lies beyond the prefix. Its requests and their business checks stay intact.
  if (end > sourceFlow.steps.length || start > sourceIndex) return false;
  let positions: Map<string, number> | undefined;
  let prerequisiteRefs: Set<string> | undefined;
  for (let index = start; index < end; index++) {
    const { asyncPoll, captures, ...prefix } = flow.steps[index - start]!;
    const {
      asyncPoll: authoredPoll,
      captures: authoredCaptures,
      ...authored
    } = sourceFlow.steps[index]!;
    if (start !== 0 && authored.seedFallbackPath) {
      authored.navigation = { kind: 'entry', path: authored.seedFallbackPath };
      authored.parameters = {};
      prerequisiteRefs ??= new Set(
        sourceFlow.steps
          .slice(0, start)
          .map(({ occurrenceId }) => occurrenceId),
      );
      authored.dependencies = authored.dependencies.filter(
        (ref) => !prerequisiteRefs!.has(ref),
      );
      delete authored.seedFallbackPath;
    }
    if (
      !equalJsonData(prefix, authored) ||
      !Object.entries(authoredCaptures).every(
        ([name, path]) => captures[name] === path,
      ) ||
      !equalJsonData(
        asyncPoll,
        authoredPoll && {
          ...authoredPoll,
          results: authoredPoll.results.filter(
            ({ afterStepRef }) =>
              (positions ??= new Map(
                sourceFlow.steps.map(({ occurrenceId }, i) => [
                  occurrenceId,
                  i,
                ]),
              )).get(afterStepRef)! < end,
          ),
        },
      )
    )
      return false;
  }

  if (!rule) {
    return (
      sameRoute &&
      end <= beforeIndex &&
      step.assertions['$.failedRuleRef'] === flow.counterexample?.ruleRef &&
      (hasProblem(ruleRejectionContract('precondition')) ||
        hasProblem(ruleRejectionContract('eligibility')) ||
        hasProblem(ruleRejectionContract('invariant')))
    );
  }
  const { distinguishingKey: key } = flow.derivation!;
  switch (rule) {
    case 'auth.unauthenticated':
    case 'auth.foreign_instance': {
      const problem =
        rule === 'auth.unauthenticated'
          ? derivedNegativeContract(rule)
          : ownershipRejectionContract(acceptance.ownership.rejectionStatus);
      return (
        auth.scheme !== 'none' &&
        step.route.requiresAuth === true &&
        (sameRoute
          ? beforeSource && sameInputs()
          : throughSource && followLocation) &&
        hasProblem(problem)
      );
    }
    case 'auth.forbidden_role':
      return (
        sameRoute &&
        beforeSource &&
        sameInputs() &&
        step.actingRoleRef !== source.actingRoleRef &&
        hasProblem(derivedNegativeContract(rule))
      );
    case 'cache.conditional_get':
      return (
        step.route.method === 'GET' &&
        step.status === 304 &&
        (sameRoute ? beforeSource : throughSource && followLocation)
      );
    case 'idempotency.replay':
    case 'concurrency.singleton_race':
      return (
        sameRoute &&
        beforeSource &&
        sameInputs() &&
        step.status === source.status &&
        (rule === 'idempotency.replay' ||
          step.raceCount === acceptance.singletonRaceConcurrency)
      );
    case 'idempotency.conflict': {
      const status = step.route.idempotencyHeader?.payloadMismatchStatus;
      return (
        sameRoute &&
        beforeSource &&
        sameInputs() &&
        step.idempotencyInitialStatus === source.status &&
        !equalJsonData(step.idempotencyConflictInputs, step.inputs) &&
        status !== undefined &&
        hasProblem({ status, code: 'idempotency.conflict' })
      );
    }
    case 'request.preconditionFailed':
      return (
        sameRoute &&
        beforeSource &&
        sameInputs() &&
        Boolean(source.ifMatchFrom) &&
        (step.staleIfMatch || !step.ifMatchFrom) &&
        hasProblem(derivedNegativeContract(rule))
      );
    case 'resource.missing': {
      if (
        !sameRoute ||
        !beforeSource ||
        source.navigation.kind !== 'entry' ||
        step.navigation.kind !== 'entry'
      )
        return false;
      const missing =
        source.stepKind === 'aggregate_read'
          ? source.navigation.path.replace(
              /\{[^{}]+\}(?=[^{}]*$)/,
              '__missing__',
            )
          : source.navigation.path.replace(/[^/]+$/, '__missing__');
      return (
        step.route.method === 'GET' &&
        missing !== source.navigation.path &&
        step.navigation.path === missing &&
        hasProblem(derivedNegativeContract(rule))
      );
    }
    case 'method.notAllowed':
      return (
        sameRoute &&
        beforeSource &&
        source.route.method === 'GET' &&
        hasProblem(derivedNegativeContract(rule))
      );
    case 'input.missing_required':
      return (
        sameRoute &&
        beforeSource &&
        Object.hasOwn(source.inputs, key) &&
        !Object.hasOwn(step.inputs, key) &&
        Object.keys(source.inputs).length ===
          Object.keys(step.inputs).length + 1 &&
        Object.entries(step.inputs).every(([name, value]) =>
          equalJsonData(source.inputs[name], value),
        ) &&
        step.assertions['$.errors[0].pointer'] ===
          `/${escapeJsonPointerSegment(key)}` &&
        hasProblem(derivedNegativeContract(rule))
      );
    case 'input.forbidden_field': {
      const fields = Object.keys(step.inputs).filter(
        (name) => !equalJsonData(step.inputs[name], source.inputs[name]),
      );
      return (
        sameRoute &&
        beforeSource &&
        fields.length === 1 &&
        (fields[0] === key ||
          (source.stepKind === 'domain_write' &&
            fields[0] === 'id' &&
            key === source.route.id)) &&
        Object.keys(source.inputs).every((name) =>
          Object.hasOwn(step.inputs, name),
        ) &&
        hasProblem(derivedNegativeContract(rule))
      );
    }
    case 'state.duplicate_singleton':
      return (
        sameRoute &&
        throughSource &&
        sameInputs() &&
        hasProblem(derivedNegativeContract(rule))
      );
    case 'state.breach_not_open':
      return (
        !sameRoute &&
        throughSource &&
        step.dependencies.includes(source.occurrenceId) &&
        key === source.route.entityRef &&
        hasProblem(derivedNegativeContract(rule))
      );
    case 'state.deadline_expired':
      return (
        sameRoute &&
        beforeSource &&
        sameInputs() &&
        acceptance.clockHeader !== null &&
        Date.parse(step.asOf) > Date.parse(source.asOf) &&
        hasProblem(derivedNegativeContract(rule))
      );
    case 'domain.before_write':
    case 'domain.on_write':
      return (
        sameRoute &&
        !beforeSource &&
        sameInputs() &&
        source.stepKind === 'domain_write' &&
        step.assertions['$.failedRuleRef'] === key &&
        hasProblem(
          ruleRejectionContract(
            rule === 'domain.before_write' ? 'precondition' : 'invariant',
          ),
        )
      );
    case 'capability.error': {
      const error = step.assertions['$.capabilityRef.errorCode'];
      if (typeof error !== 'string' || !key.endsWith(`.${error}`)) return false;
      const result = step.capabilityResults?.[key.slice(0, -error.length - 1)];
      return (
        sameRoute &&
        beforeSource &&
        sameInputs() &&
        result?.ok === false &&
        result.errorCode === error &&
        DYNAMIC_PROBLEM_CONTRACTS['capability.rejected'].allowedStatuses.some(
          (status) => hasProblem({ status, code: 'capability.rejected' }),
        )
      );
    }
  }
}
