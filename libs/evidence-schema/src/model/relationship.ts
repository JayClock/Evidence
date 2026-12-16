import { z } from 'zod';
import { EntityIdSchema } from './entity.js';
import { DomainIdSchema } from '../primitives/identifiers.js';
import { vocabularyIds, vocabularyLabels } from '../primitives/vocabulary.js';

/** Relationship kinds of the pure graph fulfillment model. */
export const RELATIONSHIP_KIND_DEFINITIONS = {
  plays_role: { label: '扮演角色（Plays Role）' },
  references: { label: '引用（References）' },
  signs: { label: '签约创建（Signs）' },
} as const satisfies Record<string, { readonly label: string }>;

export type RelationshipKind = keyof typeof RELATIONSHIP_KIND_DEFINITIONS;
export const RELATIONSHIP_KINDS = vocabularyIds(RELATIONSHIP_KIND_DEFINITIONS);
export const RelationshipKindSchema = z.enum(
  RELATIONSHIP_KINDS as unknown as [RelationshipKind, ...RelationshipKind[]],
);

export const RELATIONSHIP_FLOW_DEFINITIONS = {
  primary: { label: '正常履约' },
  breach_compensation: { label: '违约补偿' },
  escalation: { label: '争议升级' },
} as const;
export type RelationshipFlowKind = keyof typeof RELATIONSHIP_FLOW_DEFINITIONS;
export const RELATIONSHIP_FLOW_KINDS = vocabularyIds(
  RELATIONSHIP_FLOW_DEFINITIONS,
);
export const RELATIONSHIP_FLOW_LABELS = vocabularyLabels(
  RELATIONSHIP_FLOW_DEFINITIONS,
);
export const RelationshipFlowKindSchema = z.enum(
  RELATIONSHIP_FLOW_KINDS as unknown as [
    RelationshipFlowKind,
    ...RelationshipFlowKind[],
  ],
);

export const TERMINAL_REMEDY_DEFINITIONS = {
  lawsuit: { label: '诉讼' },
  arbitration: { label: '仲裁' },
  contract_termination: { label: '解除合同' },
  auto_expire: { label: '自动失效' },
  auto_terminate: { label: '自动终止' },
  legal_remedy: { label: '法律救济' },
  no_further_remedy: { label: '无后续救济' },
} as const;
export type TerminalRemedyKind = keyof typeof TERMINAL_REMEDY_DEFINITIONS;
export const TERMINAL_REMEDY_KINDS = vocabularyIds(TERMINAL_REMEDY_DEFINITIONS);
export const TERMINAL_REMEDY_LABELS = vocabularyLabels(
  TERMINAL_REMEDY_DEFINITIONS,
);
export const TerminalRemedyKindSchema = z.enum(
  TERMINAL_REMEDY_KINDS as [TerminalRemedyKind, ...TerminalRemedyKind[]],
);

export const CardinalityASTSchema = z
  .object({
    min: z.number().int().nonnegative(),
    max: z.union([z.number().int().min(1), z.literal('many')]),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.max !== 'many' && value.min > value.max) {
      ctx.addIssue({
        code: 'custom',
        message: 'cardinality min must not exceed max',
        params: { validationCode: 'relationship.cardinality' },
      });
    }
  });
export type CardinalityAST = z.infer<typeof CardinalityASTSchema>;

export const RelationshipASTSchema = z
  .object({
    type: z.literal('relationship'),
    id: DomainIdSchema,
    kind: RelationshipKindSchema,
    // Absence means primary at read time, never materialize a default on disk.
    flowKind: RelationshipFlowKindSchema.optional(),
    terminalRemedyKind: TerminalRemedyKindSchema.optional(),
    breachRuleRef: DomainIdSchema.optional(),
    sourceRef: EntityIdSchema,
    targetRef: EntityIdSchema,
    label: z.string().min(1),
    sourceCardinality: CardinalityASTSchema.optional(),
    targetCardinality: CardinalityASTSchema.optional(),
    notes: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((edge, ctx) => {
    if (
      edge.terminalRemedyKind !== undefined &&
      (edge.kind !== 'references' || edge.flowKind !== 'escalation')
    )
      ctx.addIssue({
        code: 'custom',
        path: ['terminalRemedyKind'],
        message: `创建或修改 ${edge.kind} 关系不允许填写 terminalRemedyKind（仅 references 且 flowKind 为 escalation 时可用），请移除 terminalRemedyKind 后重试。`,
      });
    if (
      edge.breachRuleRef !== undefined &&
      (edge.kind !== 'references' ||
        !(
          edge.flowKind === 'breach_compensation' ||
          (edge.flowKind === 'escalation' && edge.terminalRemedyKind)
        ))
    )
      ctx.addIssue({
        code: 'custom',
        path: ['breachRuleRef'],
        message:
          'Only a compensation or terminal hand-off may specify its breach rule.',
      });
    if (edge.kind === 'references') return;
    if (edge.kind === 'plays_role') {
      for (const field of ['sourceCardinality', 'targetCardinality'] as const) {
        if (edge[field] !== undefined)
          ctx.addIssue({
            code: 'custom',
            path: [field],
            message: `plays_role 关系不支持基数约束，请移除 ${field} 后重试。`,
            params: { validationCode: 'relationship.cardinality' },
          });
      }
    }
    if (edge.flowKind !== undefined && edge.flowKind !== 'primary')
      ctx.addIssue({
        code: 'custom',
        path: ['flowKind'],
        message: `${edge.kind} 关系仅支持正常履约流向，请移除 flowKind 后重试。`,
        params: { validationCode: 'relationship.shape' },
      });
  });
export type RelationshipAST = z.infer<typeof RelationshipASTSchema>;
