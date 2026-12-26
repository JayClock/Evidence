import {
  type DomainModelDocument,
  type RuleAST,
  RuleASTSchema,
  isContextEntity,
} from '@evidence/schema';
import { ruleTriggerIssues } from '@evidence/model-core';

import { analyzeRule } from '@evidence/cel';
import {
  assertId,
  assertUniqueId,
  fail,
  requireAttribute,
  requireEntity,
  preserveComputedSample,
} from './guards.js';
import { assignFields } from './entityMutations.js';
export function assertRuleCel(
  document: DomainModelDocument,
  rule: RuleAST,
): void {
  const diagnostic = analyzeRule(document, rule);
  if (diagnostic) fail('rule.celInvalid', `${rule.id}: ${diagnostic}`);
}

/** Validate the complete candidate before changing its target or the saved rule. */
const assertRuleWritable = (
  document: DomainModelDocument,
  candidate: unknown,
): RuleAST => {
  const shape = RuleASTSchema.safeParse(candidate);
  if (!shape.success)
    fail(
      'rule.context',
      shape.error.issues.map((issue) => issue.message).join(', '),
    );
  const rule = shape.data;
  const context = requireEntity(document, rule.contextRef);

  if (!isContextEntity(context)) {
    fail(
      'rule.context',
      `rule contextRef '${rule.contextRef}' is not a Context.`,
    );
  }

  for (const issue of ruleTriggerIssues(rule, document.relationships, (id) =>
    document.entities.find((e) => e.id === id),
  )) {
    fail('rule.context', issue.message);
  }
  if (rule.target) {
    const entity = requireEntity(document, rule.target.entityRef);
    const attribute = requireAttribute(entity, rule.target.attribute);

    if (
      attribute.derivedByRuleRef !== undefined &&
      attribute.derivedByRuleRef !== rule.id
    ) {
      fail(
        'derivation.alreadyBound',
        `'${entity.id}.${attribute.name}' is already derived by '${attribute.derivedByRuleRef}'.`,
      );
    }

    if (!('contextRef' in entity)) {
      fail(
        'rule.context',
        `entity '${entity.id}' has no Context, so it cannot own a derivation rule.`,
      );
    }

    if (entity.contextRef !== rule.contextRef) {
      fail(
        'rule.context',
        'derivation rule must belong to the target Entity Context.',
      );
    }
  }

  for (const example of rule.counterexamples ?? []) {
    // Journey step uniqueness is checked when the document expands its bindings.
    if (document.journeys.some(({ id }) => id === example.storyId)) continue;
    const story =
      document.stories.find(({ id }) => id === example.storyId) ??
      document.domainStories?.find(({ id }) => id === example.storyId);
    if (!story?.steps.some(({ id }) => id === example.atStepId))
      fail(
        'rule.context',
        `Unknown counterexample target '${example.storyId}#${example.atStepId}'.`,
      );
  }

  for (const [alias, binding] of Object.entries(rule.bindings)) {
    if (
      'ref' in binding &&
      !document.entities.some((e) => e.id === binding.ref)
    ) {
      fail(
        'rule.context',
        `binding '${alias}' references unknown id '${binding.ref}'.`,
      );
    }
  }
  return rule;
};

export const createRuleMutator = (
  draft: DomainModelDocument,
  rule: RuleAST,
  index = draft.rules.length,
): RuleAST => {
  assertId(rule.id);
  assertUniqueId(draft, rule.id);
  assertRuleWritable(draft, rule);
  assertRuleCel(draft, rule);
  if (rule.target) {
    const attribute = requireAttribute(
      requireEntity(draft, rule.target.entityRef),
      rule.target.attribute,
    );
    delete attribute.source;
    attribute.derivedByRuleRef = rule.id;
    preserveComputedSample(draft, rule.target.entityRef, rule.target.attribute);
  }
  draft.rules.splice(Math.max(0, index), 0, rule);
  return rule;
};

export const updateRuleMutator = (
  draft: DomainModelDocument,
  ruleId: string,
  patch: Readonly<Partial<Pick<RuleAST, keyof RuleAST>>>,
): RuleAST => {
  const rule = draft.rules.find((candidate) => candidate.id === ruleId);
  if (rule === undefined) fail('rule.notFound', `unknown rule '${ruleId}'.`);
  if (
    ['id', 'type', 'kind', 'contextRef', 'target'].some((key) => key in patch)
  ) {
    fail(
      'rule.context',
      'id, type, kind, contextRef and target are immutable once a rule is saved.',
    );
  }
  const candidate = { ...rule };
  assignFields(candidate, patch);
  const next = assertRuleWritable(draft, candidate);
  assertRuleCel(draft, next);
  assignFields(rule, patch);
  return rule;
};

export interface DeleteRuleOptions {
  cascade?: boolean;
}

export const deleteRuleMutator = (
  draft: DomainModelDocument,
  ruleId: string,
  options: DeleteRuleOptions = {},
): boolean => {
  const index = draft.rules.findIndex((rule) => rule.id === ruleId);
  if (index === -1) fail('rule.notFound', `unknown rule '${ruleId}'.`);
  const branches = draft.stories.filter(
    (story) => story.forkedFrom?.triggerRuleRef === ruleId,
  );
  if (branches.length)
    fail(
      'rule.referenced',
      `rule '${ruleId}' is a story fork trigger.`,
      branches.map((story) => story.id),
    );
  const holders = draft.entities.filter((entity) =>
    entity.attributes?.some(
      (attribute) => attribute.derivedByRuleRef === ruleId,
    ),
  );
  if (holders.length > 0 && !options.cascade)
    fail(
      'rule.referenced',
      `rule '${ruleId}' is still the derivation of an attribute.`,
      holders.map((entity) => entity.id),
    );
  for (const entity of holders) {
    for (const attribute of entity.attributes ?? []) {
      if (attribute.derivedByRuleRef === ruleId)
        delete attribute.derivedByRuleRef;
    }
  }
  draft.rules.splice(index, 1);
  return true;
};
