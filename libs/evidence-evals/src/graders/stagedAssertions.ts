import {
  computeSubgraphDependencyClosure,
  createDomainGraph,
  indexStoryReview,
  projectDisputeEvidenceChain,
  type SensorIssue,
} from '@evidence/model-core';
import {
  indexAggregateOwnerParties,
  isContextEntity,
  isFulfillmentConfirmation,
  isParticipantEntity,
  isPartyRole,
  type DomainModelDocument,
} from '@evidence/schema';

export interface StagedChecks {
  assumptionDecision?: {
    id: string;
    status: 'user_confirmed' | 'user_overridden';
    choice: string;
  };
  sharedSubject?: { contractKeys: string[]; subjectKey: string };
  proofProvider?: {
    anchorKey: string;
    confirmationKey: string;
    variationOf?: string;
  };
  disputeEvidence?: {
    storyId: string;
    stepId: string;
    field: string;
    value: string | number;
    missingField: string;
  };
  domainAutonomy?: {
    contextKey: string;
    rootKey: string;
    writerKey: string;
    storyId: string;
  };
  readDenial?: {
    storyId: string;
    readerKey: string;
    deniedKey: string;
    targetKey: string;
  };
}

export function stagedIssues(
  before: DomainModelDocument,
  document: DomainModelDocument,
  checks: StagedChecks,
): string[] {
  const graph = createDomainGraph(document);
  const ids = new Map(
    graph.entities().map((entity) => [entity.key, entity.id]),
  );
  const byKey = (key: string) => graph.getEntity(ids.get(key) ?? '');
  const issues: string[] = [];
  if (checks.assumptionDecision) {
    const { id, status, choice } = checks.assumptionDecision;
    const previous = before.assumptions?.find((item) => item.id === id);
    const next = document.assumptions?.find((item) => item.id === id);
    if (
      previous?.status !== 'ai_assumed' ||
      next?.status !== status ||
      next.currentChoice !== choice ||
      (status === 'user_overridden' && previous.currentChoice === choice)
    )
      issues.push(`assumptionDecision: ${id}`);
  }
  if (checks.sharedSubject) {
    const { contractKeys, subjectKey } = checks.sharedSubject;
    if (
      !contractKeys.every((key) => {
        const contract = byKey(key);
        return (
          contract?.category === 'evidence' &&
          contract.kind === 'contract' &&
          graph
            .subjectMattersOf(contract.id)
            .some((item) => item.key === subjectKey)
        );
      })
    )
      issues.push(`sharedSubject: ${subjectKey}`);
  }
  if (checks.proofProvider) {
    const { anchorKey, confirmationKey, variationOf } = checks.proofProvider;
    const anchor = byKey(anchorKey);
    const provider = byKey(confirmationKey);
    const newBinding =
      isFulfillmentConfirmation(anchor) &&
      isFulfillmentConfirmation(provider) &&
      !!anchor.contextRef &&
      !!provider.contextRef &&
      anchor.contextRef !== provider.contextRef &&
      !graph
        .outgoing(anchor.id)
        .some(
          (edge) =>
            edge.kind === 'references' &&
            (edge.flowKind ?? 'primary') === 'primary' &&
            edge.targetRef === provider.id,
        ) &&
      graph
        .playedEvidenceRolesOf(provider.id)
        .some(
          (role) =>
            role.contextRef === anchor.contextRef &&
            graph
              .outgoing(anchor.id)
              .some(
                (edge) =>
                  edge.kind === 'references' &&
                  (edge.flowKind ?? 'primary') === 'primary' &&
                  edge.targetRef === role.id,
              ) &&
            !before.relationships.some(
              (edge) =>
                edge.kind === 'plays_role' &&
                edge.sourceRef === provider.id &&
                edge.targetRef === role.id,
            ),
        );
    if (
      !newBinding ||
      !provider ||
      (variationOf &&
        !document.journeys.some(
          (journey) =>
            journey.rootStoryId === variationOf &&
            journey.roleBindings.some((binding) =>
              document.stories.some(
                (story) =>
                  story.id === binding.providerStoryId &&
                  story.tags?.includes(`variation:${variationOf}`) &&
                  story.steps.some(
                    (step) =>
                      step.id === binding.returnStepId &&
                      step.workObjectRef === provider.id,
                  ),
              ),
            ),
        ))
    )
      issues.push(`proofProvider: ${confirmationKey}`);
  }
  if (checks.disputeEvidence) {
    const { storyId, stepId, field, value, missingField } =
      checks.disputeEvidence;
    const index = indexStoryReview(document);
    if (
      !document.disputes?.some((dispute) => {
        if (
          before.disputes?.some(({ id }) => id === dispute.id) ||
          !dispute.suggestedGapFix
        )
          return false;
        const chain = projectDisputeEvidenceChain(index, dispute).filter(
          ({ stepRef }) =>
            stepRef.storyId === storyId && stepRef.stepId === stepId,
        );
        return (
          chain.some(
            (item) =>
              item.proofField === field &&
              item.status === 'supported' &&
              item.proofValue === value,
          ) &&
          chain.some(
            (item) =>
              item.proofField === missingField &&
              item.status === 'missing' &&
              item.proofValue === undefined,
          )
        );
      })
    )
      issues.push(`disputeEvidence: ${storyId}#${stepId}`);
  }
  if (checks.domainAutonomy) {
    const { contextKey, rootKey, writerKey, storyId } = checks.domainAutonomy;
    const context = byKey(contextKey);
    const root = byKey(rootKey);
    const writer = byKey(writerKey);
    const story = document.domainStories?.find(({ id }) => id === storyId);
    const writesRoot = (step: NonNullable<typeof story>['steps'][number]) =>
      step.actingRoleRef === writer?.id && step.entityRef === root?.id;
    const create = story?.steps.find(
      (step) => writesRoot(step) && step.operation === 'create',
    );
    const update =
      create &&
      story?.steps.find(
        (step) =>
          writesRoot(step) &&
          step.operation === 'update' &&
          step.targetStepRef === create.id,
      );
    if (
      !isContextEntity(context) ||
      context.kind !== 'domain' ||
      !isParticipantEntity(root) ||
      root.contextRef !== context.id ||
      !context.rootRefs?.includes(root.id) ||
      !isPartyRole(writer) ||
      writer.contextRef !== context.id ||
      root.roleRefs?.length !== 1 ||
      root.roleRefs[0] !== writer.id ||
      !graph
        .partiesOfRole(writer.id)
        .some(
          (party) =>
            party.id === indexAggregateOwnerParties(document).get(root.id),
        ) ||
      !graph
        .rulesInContext(context.id)
        .some(
          (rule) =>
            rule.kind === 'precondition' &&
            rule.trigger?.event === 'before_write' &&
            rule.trigger.subjectRef === root.id,
        ) ||
      story?.contextRef !== context.id ||
      story.rootEntityRef !== root.id ||
      !create ||
      !update ||
      !story.steps.some(
        (step) =>
          writesRoot(step) &&
          step.operation === 'read' &&
          (step.targetStepRef === create.id ||
            step.targetStepRef === update.id),
      )
    )
      issues.push(`domainAutonomy: ${storyId}`);
  }
  if (checks.readDenial) {
    const { storyId, readerKey, deniedKey, targetKey } = checks.readDenial;
    if (
      before.readStories.some(({ id }) => id === storyId) ||
      !document.readStories.some(
        (story) =>
          story.id === storyId &&
          story.origin === 'authored' &&
          story.steps.some(
            (step) =>
              step.readKind === 'canonical_detail' &&
              step.actorRef === ids.get(readerKey) &&
              step.targetEntityRef === ids.get(targetKey) &&
              step.deniedActorRefs?.some((id) => id === ids.get(deniedKey)),
          ),
      )
    )
      issues.push(`readDenial: ${storyId}`);
  }
  return issues;
}

/** This harness stops before the desktop background hardening queue runs. */
export function expectedPendingHardening(
  document: DomainModelDocument,
  decision: StagedChecks['assumptionDecision'],
  issue: SensorIssue,
): boolean {
  if (!decision || issue.code !== 'STORY_HARDENING_REQUIRED') return false;
  const ref = issue.issueId.split(':').at(-1);
  const [storyId, stepId] = ref?.split('#') ?? [];
  if (!storyId || !stepId) return false;
  return (
    computeSubgraphDependencyClosure(
      indexStoryReview(document),
      storyId,
      stepId,
    )?.assumptions.some(
      ({ id, status }) => id === decision.id && status === decision.status,
    ) ?? false
  );
}
