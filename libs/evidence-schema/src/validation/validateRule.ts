import type { DomainModelDocument } from '../model/document.js';
import { ownerContextOf, isContextEntity } from '../model/entity.js';
import {
  decisionRequestRef,
  isRuleClockBinding,
  sameBreachDecision,
  type RuleAST,
} from '../model/rule.js';
import { isTerminalHandoff } from '../queries/storyWorkObject.js';
import {
  addIssue,
  entityOf,
  type IssueContext,
  type ModelIndex,
  type Path,
} from './modelIndex.js';

import { ruleTriggerIssuesBySource } from './validateRuleTrigger.js';

export const validateRules = (
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: IssueContext,
): void => {
  const stories = new Map(
    [...document.stories, ...(document.domainStories ?? [])].map((story) => [
      story.id,
      story,
    ]),
  );
  const journeys = new Set(document.journeys.map(({ id }) => id));
  const resolve = (id: string) => entityOf(index, id);
  const outgoing = (id: string) => index.outgoing.get(id) ?? [];
  const breaches = new Map<string, RuleAST[]>();
  for (const [position, rule] of document.rules.entries()) {
    const path = ['rules', position] as Path;
    if (rule.kind === 'breach') {
      const request = decisionRequestRef(rule);
      if (request) {
        const group = breaches.get(request) ?? [];
        const existing = group.find((candidate) =>
          sameBreachDecision(candidate, rule),
        );
        if (existing)
          addIssue(
            ctx,
            'rule.duplicate',
            path,
            `Decision duplicates breach rule '${existing.id}'; edit the existing rule instead.`,
            rule.id,
          );
        group.push(rule);
        breaches.set(request, group);
      }
    }
    if (!isContextEntity(entityOf(index, rule.contextRef))) {
      addIssue(
        ctx,
        'rule.contextRef.unresolved',
        [...path, 'contextRef'],
        `rule contextRef '${rule.contextRef}' must reference a Context.`,
        rule.id,
      );
    }
    // A derivation attached to an unaddressable original is a trace-only
    // calculation. It is not run by a write route and may be tried explicitly.
    const automatic =
      rule.kind !== 'derivation' ||
      resolve(rule.target.entityRef)?.kind !== 'other_evidence' ||
      isTerminalHandoff(
        rule.target.entityRef,
        outgoing(rule.target.entityRef),
        resolve,
      );
    for (const [variable, binding] of Object.entries(rule.bindings)) {
      const bindingPath = [...path, 'bindings', variable];
      if ('ref' in binding) {
        const target = resolve(binding.ref);
        if (!target) {
          addIssue(
            ctx,
            'rule.binding.unresolved',
            bindingPath,
            `binding references unknown id '${binding.ref}'.`,
            rule.id,
          );
        } else if (
          automatic &&
          target.kind === 'other_evidence' &&
          !isTerminalHandoff(target.id, outgoing(target.id), resolve)
        ) {
          addIssue(
            ctx,
            'rule.binding.noSource',
            bindingPath,
            `No automatic fact source for ordinary other_evidence '${binding.ref}'. Keep the original as supporting evidence; bind an independently emitted confirmation or its evidence role.`,
            rule.id,
          );
        }
      } else if (automatic) {
        // Derivations and evidence triggers receive a business clock. Domain
        // writes instead supply previous, next and operation to their CEL scope.
        const domainWrite =
          rule.trigger?.event === 'before_write' ||
          rule.trigger?.event === 'on_write';
        const supplied = domainWrite
          ? (variable === 'operation' && binding.type === 'string') ||
            ((variable === 'previous' || variable === 'next') &&
              binding.type === 'dynamic')
          : isRuleClockBinding(variable, binding);
        if (!supplied)
          addIssue(
            ctx,
            'rule.binding.noSource',
            bindingPath,
            `No automatic value for '${variable}' (${binding.type}). Bind a modeled fact or use the clock alias now/asOf with type timestamp on evidence rules.`,
            rule.id,
          );
      }
    }
    for (const issue of ruleTriggerIssuesBySource(rule, outgoing, resolve)) {
      addIssue(
        ctx,
        issue.code,
        [...path, 'trigger', issue.field],
        issue.message,
        rule.id,
      );
    }
    for (const [index, example] of (rule.counterexamples ?? []).entries()) {
      const story = stories.get(example.storyId);
      // Journey targets are checked alongside their expansion.
      if (
        !journeys.has(example.storyId) &&
        !story?.steps.some(({ id }) => id === example.atStepId)
      )
        addIssue(
          ctx,
          'rule.counterexample.unresolved',
          [...path, 'counterexamples', index, story ? 'atStepId' : 'storyId'],
          `unknown counterexample target '${example.storyId}#${example.atStepId}'`,
          rule.id,
        );
    }
    if (rule.kind !== 'derivation' || rule.target === undefined) continue;
    const entity = entityOf(index, rule.target.entityRef);
    if (entity === undefined) {
      addIssue(
        ctx,
        'rule.target.unresolved',
        [...path, 'target'],
        `unknown target entity '${rule.target.entityRef}'.`,
        rule.id,
      );
      continue;
    }
    const attribute = entity.attributes?.find(
      (item) => item.name === rule.target?.attribute,
    );
    if (attribute === undefined) {
      addIssue(
        ctx,
        'rule.target.unresolved',
        [...path, 'target'],
        `target entity '${rule.target.entityRef}' has no attribute '${rule.target.attribute}'.`,
        rule.id,
      );
    } else if (attribute.derivedByRuleRef !== rule.id) {
      addIssue(
        ctx,
        'rule.derivation.mismatch',
        [...path, 'target'],
        `derivation Rule must be referenced by '${rule.target.entityRef}.${rule.target.attribute}'.`,
        rule.id,
      );
    }
  }
};

export const validateDerivedAttributes = (
  index: ModelIndex,
  ctx: IssueContext,
): void => {
  for (const [entityId, indexed] of index.entities) {
    for (const [position, attribute] of (
      indexed.value.attributes ?? []
    ).entries()) {
      if (attribute.derivedByRuleRef === undefined) continue;
      const rule = index.rules.get(attribute.derivedByRuleRef);
      const path = [
        'entities',
        indexed.position,
        'attributes',
        position,
      ] as Path;
      if (rule === undefined) continue;
      if (
        rule.kind !== 'derivation' ||
        rule.target?.entityRef !== entityId ||
        rule.target.attribute !== attribute.name
      ) {
        addIssue(
          ctx,
          'rule.derivation.mismatch',
          path,
          `derivedByRuleRef '${attribute.derivedByRuleRef}' must target this exact attribute.`,
          entityId,
        );
      }
      if (rule?.contextRef !== ownerContextOf(indexed.value)) {
        addIssue(
          ctx,
          'rule.derivation.context',
          path,
          'derivation Rule must belong to the target Entity Context.',
          entityId,
        );
      }
    }
  }
};
