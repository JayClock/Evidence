import type { DomainModelDocument } from '../model/document.js';
import { ownerContextOf, isContextEntity } from '../model/entity.js';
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
  for (const [position, rule] of document.rules.entries()) {
    const path = ['rules', position] as Path;
    if (!isContextEntity(entityOf(index, rule.contextRef))) {
      addIssue(
        ctx,
        'rule.contextRef.unresolved',
        [...path, 'contextRef'],
        `rule contextRef '${rule.contextRef}' must reference a Context.`,
        rule.id,
      );
    }
    for (const [variable, binding] of Object.entries(rule.bindings)) {
      if (
        typeof binding === 'object' &&
        binding !== null &&
        'ref' in binding &&
        typeof binding.ref === 'string' &&
        !index.entities.has(binding.ref)
      ) {
        addIssue(
          ctx,
          'rule.binding.unresolved',
          [...path, 'bindings', variable],
          `binding references unknown id '${binding.ref}'.`,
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
