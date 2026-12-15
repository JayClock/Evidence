import { z } from 'zod';
import {
  AttributeSourceSchema,
  EVIDENCE_TIME_ATTRIBUTES,
  EntityIdSchema,
  EntityKeySchema,
  canonicalTimeRoleForName,
  FulfillmentActionSchema,
  NamedEntitySchema,
  type TimeRole,
} from '../model/entity.js';
import {
  AttributeNameSchema,
  DomainIdSchema,
} from '../primitives/identifiers.js';
import { JsonObjectSchema, TimestampSchema } from '../primitives/json.js';
import {
  CardinalityASTSchema,
  TerminalRemedyKindSchema,
} from '../model/relationship.js';
import { StoryForkAnchorSchema, StoryNarrationSchema } from '../model/story.js';
import { RuleBindingSchema, RuleTriggerSchema } from '../model/rule.js';
import { ValueTypeSchema } from '../primitives/valueTypes.js';

const namedRule = z
  .object({ id: DomainIdSchema, label: z.string().trim().min(1) })
  .strict();
const attribute = z
  .object({
    name: AttributeNameSchema,
    label: z.string().trim().min(1),
    meaning: z.string().trim().min(1),
  })
  .strict();
const time = <Name extends string, Role extends TimeRole>(
  name: Name,
  role: Role,
) => attribute.extend({ name: z.literal(name), timeRole: z.literal(role) });
const interval = EVIDENCE_TIME_ATTRIBUTES.rfp;
const intervalTime = z.discriminatedUnion('timeRole', [
  time(interval.start, 'start'),
  time(interval.deadline, 'deadline'),
]);
const keyData = attribute
  .extend({ valueType: ValueTypeSchema, required: z.boolean() })
  .strict();
const condition = z.string().trim().min(1);
const confirmation = NamedEntitySchema.extend({
  responsibleRoleRef: EntityIdSchema.optional(),
  occurrence: attribute.omit({ name: true }).optional(),
  keyData: z
    .array(
      keyData.refine(
        ({ name }) =>
          canonicalTimeRoleForName('fulfillment_confirmation', name) ===
          undefined,
        { path: ['name'], message: '请通过 occurrence 声明确认时标。' },
      ),
    )
    .optional(),
}).strict();
const request = NamedEntitySchema.extend({
  responsibleRoleRef: EntityIdSchema.optional(),
  deadlineMeaning: condition,
  fulfillmentAction: FulfillmentActionSchema.optional().describe(
    '义务方应完成的业务动作，不是请求或确认单据名称。',
  ),
}).strict();
const rule = namedRule
  .extend({
    description: condition,
    expression: condition,
    bindings: z.record(z.string(), RuleBindingSchema),
  })
  .strict();

const stub = NamedEntitySchema.extend({
  contextRef: EntityIdSchema.describe('已知归属的合同或前期上下文 UUID。'),
  responsibleRoleRef: EntityIdSchema.optional().describe(
    '同一上下文内负责该凭证的参与方角色 UUID。',
  ),
  keyData: z.array(keyData).optional(),
});
const evidenceStub = z
  .discriminatedUnion('stage', [
    stub.extend({
      stage: z.enum(['rfp', 'proposal']),
      times: z.array(intervalTime).length(2),
      responsibleRoleRef: EntityIdSchema,
      subjectMatter: z.literal('service').optional(),
      subjectRef: EntityIdSchema.optional(),
      subjectCardinality: CardinalityASTSchema.optional(),
      predecessorRef: EntityIdSchema.optional(),
    }),
    stub.extend({
      stage: z.literal('fulfillment'),
      responsibleRoleRef: EntityIdSchema,
      times: z
        .array(
          time(
            EVIDENCE_TIME_ATTRIBUTES.other_evidence.occurrence,
            'occurrence',
          ),
        )
        .length(1),
    }),
  ])
  .superRefine(({ stage, times, keyData }, ctx) => {
    if (times?.length === 2 && times[0]!.timeRole === times[1]!.timeRole) {
      ctx.addIssue({
        code: 'custom',
        path: ['times', 1, 'timeRole'],
        message: '业务时标角色不能重复。',
      });
    }
    const kind = stage === 'fulfillment' ? 'other_evidence' : stage;
    for (const [index, field] of (keyData ?? []).entries()) {
      if (canonicalTimeRoleForName(kind, field.name) !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['keyData', index, 'name'],
          message: '请通过 times 声明标准时标。',
        });
      }
    }
  });
const fulfillmentPair = z.strictObject({
  contextRef: EntityIdSchema,
  request: request.required({ responsibleRoleRef: true }),
  result: z.discriminatedUnion('kind', [
    confirmation
      .required({ responsibleRoleRef: true })
      .extend({ kind: z.literal('confirmation') }),
    z.strictObject({ kind: z.literal('proof_role'), roleRef: EntityIdSchema }),
  ]),
});
export const BatchAddEvidenceInputSchema = z
  .strictObject({
    evidences: z.array(evidenceStub).min(1).optional(),
    fulfillmentPairs: z.array(fulfillmentPair).min(1).optional(),
  })
  .refine(
    ({ evidences, fulfillmentPairs }) =>
      evidences !== undefined || fulfillmentPairs !== undefined,
    {
      message: '请提交凭证或完整的履约对。',
    },
  );

export const SplitEvidenceToPairInputSchema = z
  .object({
    evidenceRef: EntityIdSchema,
    request: z.discriminatedUnion('mode', [
      request.extend({ mode: z.literal('create') }).strict(),
      z.object({ mode: z.literal('reuse'), ref: EntityIdSchema }).strict(),
    ]),
    fulfillerRoleRef: EntityIdSchema.optional(),
    inputAttributes: z
      .array(
        z
          .object({
            confirmationAttribute: AttributeNameSchema,
            requestAttribute: AttributeNameSchema,
          })
          .strict(),
      )
      .optional(),
  })
  .strict();

const reuse = z
  .object({ mode: z.literal('reuse'), ref: EntityIdSchema })
  .strict();

export const LinkChannelResponseInputSchema = z
  .object({
    responseRef: EntityIdSchema.describe('新一轮凭证（报价或反要约）'),
    predecessorRef: EntityIdSchema.describe('它所回应的上一轮凭证'),
  })
  .strict();

export const IdentifySubjectMatterInputSchema = z
  .object({
    evidenceRefs: z.array(EntityIdSchema).min(1),
    cardinality: CardinalityASTSchema.optional(),
    entryPlacement: z.enum(['anchored', 'top_level']).optional(),
    subjectMatter: z.discriminatedUnion('mode', [
      NamedEntitySchema.extend({
        mode: z.literal('create'),
        domainContextRef: EntityIdSchema,
      }).strict(),
      reuse,
    ]),
  })
  .strict();

export const BindPartyRoleInputSchema = z
  .object({
    contextRef: EntityIdSchema.describe('合同或前期上下文。'),
    partyRole: z.discriminatedUnion('mode', [
      NamedEntitySchema.extend({ mode: z.literal('create') }).strict(),
      reuse,
    ]),
    participantRef:
      EntityIdSchema.optional().describe('扮演该角色的现有参与方。'),
    responsibleEvidenceRefs: z
      .array(EntityIdSchema)
      .optional()
      .describe('同一上下文内由此角色负责的凭证。'),
  })
  .strict();

export const BindKeyDataSourceInputSchema = z
  .object({
    evidenceRef: EntityIdSchema,
    attribute: AttributeNameSchema,
    decision: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('unknown') }).strict(),
      z
        .object({
          kind: z.literal('direct'),
          source: AttributeSourceSchema,
          createFromOutput: z
            .boolean()
            .optional()
            .describe(
              '能力输出绑定到新字段时设为 true，按输出定义建立字段并登记关键数据。',
            ),
        })
        .strict(),
      z
        .object({
          kind: z.literal('derived'),
          rule: rule.extend({ resultType: ValueTypeSchema }).strict(),
        })
        .strict(),
      z
        .object({ kind: z.literal('expression'), expression: condition })
        .strict()
        .describe('按当前字段推导绑定，或保留已有规则的元数据并更新公式。'),
    ]),
  })
  .strict();

export const RecordBreachOutcomeInputSyntaxSchema = z
  .object({
    requestRef: EntityIdSchema.describe('原履约请求，也可以是既有补偿请求。'),
    condition: condition.describe('经业务确认的违约触发条件。'),
    forkSource: StoryForkAnchorSchema.pick({
      storyId: true,
      stepId: true,
      asOf: true,
    })
      .extend({
        narration: StoryNarrationSchema.optional(),
        values: JsonObjectSchema.optional().describe(
          '分支首步的业务字段值。补偿请求声明 deadlineMeaning 时须提供经业务确认的 expired_at。',
        ),
      })
      .optional(),
    outcome: z.discriminatedUnion('kind', [
      z
        .object({
          kind: z.literal('compensation_pair'),
          request: request.extend({
            key: EntityKeySchema.optional().describe('省略时自动分配业务键。'),
          }),
          confirmation: confirmation
            .extend({
              key: EntityKeySchema.optional().describe(
                '省略时自动分配业务键。',
              ),
            })
            .describe(
              '原文未明确确认方式时，提出待拍板的业务假设并说明其影响。',
            )
            .optional(),
        })
        .strict(),
      z
        .object({
          kind: z.literal('terminal_escalation'),
          remedyKind: TerminalRemedyKindSchema,
          handoff: NamedEntitySchema.extend({
            key: EntityKeySchema.optional().describe('省略时自动分配业务键。'),
            responsibleRoleRef: EntityIdSchema.optional(),
            keyData: z.array(keyData).optional(),
          }).strict(),
        })
        .strict(),
    ]),
    breachRule: rule.extend({ trigger: RuleTriggerSchema }).optional(),
  })
  .strict();

export const RecordBreachOutcomeInputSchema =
  RecordBreachOutcomeInputSyntaxSchema.superRefine(
    ({ forkSource, outcome }, ctx) => {
      if (
        !forkSource ||
        outcome.kind !== 'compensation_pair' ||
        outcome.request.deadlineMeaning === undefined
      )
        return;
      const { deadline } = EVIDENCE_TIME_ATTRIBUTES.fulfillment_request;
      const expiredAt = TimestampSchema.safeParse(
        forkSource.values?.[deadline],
      );
      const path = ['forkSource', 'values', deadline];
      if (!expiredAt.success) {
        ctx.addIssue({
          code: 'custom',
          path,
          message:
            '请在 expired_at 填写经业务确认的履约截止时间（含时区的 RFC 3339 时间戳）。',
        });
      } else if (
        forkSource.asOf &&
        Date.parse(expiredAt.data) < Date.parse(forkSource.asOf)
      ) {
        ctx.addIssue({
          code: 'custom',
          path,
          message: '履约截止时间 expired_at 不能早于违约分支首步的业务时点。',
        });
      }
    },
  );

export const AssignFulfillmentContextInputSchema = z
  .object({
    requestRef: EntityIdSchema,
    contextRef: EntityIdSchema,
  })
  .strict();

export type BatchAddEvidenceInput = z.infer<typeof BatchAddEvidenceInputSchema>;
export type SplitEvidenceToPairInput = z.infer<
  typeof SplitEvidenceToPairInputSchema
>;
export type LinkChannelResponseInput = z.infer<
  typeof LinkChannelResponseInputSchema
>;
export type IdentifySubjectMatterInput = z.infer<
  typeof IdentifySubjectMatterInputSchema
>;
export type BindPartyRoleInput = z.infer<typeof BindPartyRoleInputSchema>;
export type BindKeyDataSourceInput = z.infer<
  typeof BindKeyDataSourceInputSchema
>;
export type RecordBreachOutcomeInput = z.infer<
  typeof RecordBreachOutcomeInputSchema
>;
export type AssignFulfillmentContextInput = z.infer<
  typeof AssignFulfillmentContextInputSchema
>;
