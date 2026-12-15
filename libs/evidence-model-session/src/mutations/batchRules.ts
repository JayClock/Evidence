import { z } from 'zod';
import {
  DomainIdSchema,
  RuleASTSyntaxSchema,
  RuleBindingSchema,
  RuleTargetSchema,
  RuleTriggerSchema,
  type DomainModelDocument,
  type RuleBinding,
} from '@evidence/schema';
import { EntityRefSchema, entityIdOf } from './resolveRef.js';
import {
  createRuleMutator,
  updateRuleMutator,
  deleteRuleMutator,
} from './ruleMutations.js';
import { fail } from './guards.js';

export const RuleBindingsDraftSchema = z.record(
  RuleASTSyntaxSchema.shape.bindings.keyType,
  z.union([
    RuleBindingSchema.options[0].extend({ ref: EntityRefSchema }),
    RuleBindingSchema.options[1],
  ]),
);
export const RuleTriggerDraftSchema = RuleTriggerSchema.extend({
  subjectRef: EntityRefSchema,
  requestRef: EntityRefSchema.optional(),
});
export const RuleDraftSchema = RuleASTSyntaxSchema.extend({
  contextRef: EntityRefSchema,
  target: RuleTargetSchema.extend({ entityRef: EntityRefSchema }).optional(),
  bindings: RuleBindingsDraftSchema,
  trigger: RuleTriggerDraftSchema.optional(),
});
const RulePatchSchema = RuleDraftSchema.omit({
  id: true,
  type: true,
  kind: true,
  contextRef: true,
  target: true,
}).partial();
export const MutateRulesInputSchema = z
  .strictObject({
    upsert: z
      .array(
        z.union([
          z.strictObject({
            rule: RuleDraftSchema,
            index: z.number().int().nonnegative().optional(),
          }),
          z.strictObject({ ruleId: DomainIdSchema, patch: RulePatchSchema }),
        ]),
      )
      .optional(),
    removeIds: z.array(DomainIdSchema).optional(),
    cascade: z.boolean().optional(),
  })
  .refine(
    ({ upsert, removeIds }) => Boolean(upsert?.length || removeIds?.length),
    '请提交待保存或删除的规则。',
  );

export function resolveRuleBindings(
  draft: DomainModelDocument,
  bindings: Record<string, RuleBinding>,
) {
  return Object.fromEntries(
    Object.entries(bindings).map(([name, binding]) => [
      name,
      'ref' in binding
        ? { ...binding, ref: entityIdOf(draft, binding.ref) }
        : binding,
    ]),
  );
}

export function resolveRuleTrigger(
  draft: DomainModelDocument,
  trigger: z.output<typeof RuleTriggerDraftSchema>,
) {
  return {
    ...trigger,
    subjectRef: entityIdOf(draft, trigger.subjectRef),
    ...(trigger.requestRef && {
      requestRef: entityIdOf(draft, trigger.requestRef),
    }),
  };
}

export function mutateRules(
  draft: DomainModelDocument,
  {
    upsert = [],
    removeIds = [],
    cascade,
  }: z.output<typeof MutateRulesInputSchema>,
) {
  const createdIds: string[] = [];
  for (const item of upsert) {
    if ('ruleId' in item) {
      const { bindings, trigger, ...patch } = item.patch;
      updateRuleMutator(draft, item.ruleId, {
        ...patch,
        ...(bindings && { bindings: resolveRuleBindings(draft, bindings) }),
        ...(trigger && { trigger: resolveRuleTrigger(draft, trigger) }),
      });
      continue;
    }
    const { contextRef, bindings, trigger, target, ...fields } = item.rule;
    const rule = {
      ...fields,
      contextRef: entityIdOf(draft, contextRef),
      bindings: resolveRuleBindings(draft, bindings),
      ...(trigger && { trigger: resolveRuleTrigger(draft, trigger) }),
      ...(target && {
        target: { ...target, entityRef: entityIdOf(draft, target.entityRef) },
      }),
    };
    const existing = draft.rules.find(({ id }) => id === rule.id);
    if (existing) {
      if (
        existing.contextRef !== rule.contextRef ||
        existing.kind !== rule.kind ||
        existing.target?.entityRef !== rule.target?.entityRef ||
        existing.target?.attribute !== rule.target?.attribute
      )
        fail(
          'rule.context',
          `规则 ${rule.id} 的归属、种类和派生目标不能更改。`,
        );
      const {
        id,
        type: _type,
        kind: _kind,
        contextRef: _context,
        target: _target,
        ...patch
      } = rule;
      updateRuleMutator(draft, id, patch);
    } else createdIds.push(createRuleMutator(draft, rule, item.index).id);
  }
  for (const id of removeIds) deleteRuleMutator(draft, id, { cascade });
  return { createdIds };
}
