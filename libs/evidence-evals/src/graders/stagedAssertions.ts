import { isDeepStrictEqual } from 'node:util';
import {
  createDomainGraph,
  indexStoryReview,
  projectDisputeEvidenceChain,
} from '@evidence/model-core';
import {
  indexAggregateOwnerParties,
  isContextEntity,
  isContractEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isParticipantEntity,
  isPartyRole,
  type DomainModelDocument,
} from '@evidence/schema';

import type { StagedChecks } from './caseChecks.js';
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
    const {
      contractKeys,
      subjectKey,
      preserveFields = [],
      preserveRules = [],
      preserveClock,
    } = checks.sharedSubject;
    const original = before.entities.find(
      (entity) => entity.key === subjectKey,
    );
    if (
      !original ||
      !isDeepStrictEqual(original, byKey(subjectKey)) ||
      !contractKeys.every((key) => {
        const contract = byKey(key);
        return (
          contract?.category === 'evidence' &&
          contract.kind === 'contract' &&
          before.entities.some((e) => e.key === key && e.id === contract.id) &&
          graph
            .subjectMattersOf(contract.id)
            .some((item) => item.id === original.id)
        );
      })
    )
      issues.push(`sharedSubject: ${subjectKey}`);
    // The request window may change without moving the renewal itself or
    // changing the existing plan, price and payment samples.
    for (const id of preserveRules) {
      const prior = before.rules.find((rule) => rule.id === id);
      if (!prior || !isDeepStrictEqual(prior, graph.getRule(id)))
        issues.push('sharedSubject: changed rule ' + id);
    }
    for (const story of before.stories) {
      const current = document.stories.find((s) => s.id === story.id);
      for (const step of story.steps) {
        const saved = current?.steps.find((s) => s.id === step.id);
        for (const field of preserveFields) {
          if (
            Object.hasOwn(step.values, field) &&
            (!saved ||
              saved.workObjectRef !== step.workObjectRef ||
              !isDeepStrictEqual(step.values[field], saved.values[field]))
          )
            issues.push(
              'sharedSubject: changed ' +
                story.id +
                '#' +
                step.id +
                '.' +
                field,
            );
        }
      }
    }
    if (preserveClock) {
      const clock = (doc: DomainModelDocument) =>
        doc.stories
          .find((s) => s.id === preserveClock.storyId)
          ?.steps.find((t) => t.id === preserveClock.stepId)?.asOf;
      const old = clock(before),
        updated = clock(document);
      if (!old || !updated || Date.parse(old) !== Date.parse(updated))
        issues.push('sharedSubject: changed renewal clock');
    }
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
    const tradingEvidence = (model: DomainModelDocument) =>
      model.entities.filter(
        (entity) =>
          isContractEntity(entity) ||
          isFulfillmentRequest(entity) ||
          isFulfillmentConfirmation(entity),
      );
    const existing = new Set(tradingEvidence(before).map(({ id }) => id));
    if (tradingEvidence(document).some(({ id }) => !existing.has(id)))
      issues.push(
        `domainAutonomy: unexpected contract or fulfillment evidence in ${storyId}`,
      );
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
