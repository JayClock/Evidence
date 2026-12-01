import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import {
  MODEL_OPERATORS,
  ModelMutationError,
  createModelSession,
  prepareCommittedTransaction,
  type DualChannelOperatorName,
  type DualOperatorCommand,
  type ExternalOperatorSource,
  type ModelPatchRequest,
  type ModelPatchResult,
} from '@evidence-poc/evidence-model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence-poc/evidence-model-core/testing';
import { DomainModelValidationError } from '@evidence-poc/evidence-schema';
import { createModelTools } from './index.js';

const story = createPaymentStory();
const [sign] = story.steps;
const missing = 'missing.object';
const clearance = {
  name: 'Dispute Referral',
  label: '争议移交',
};
const calculator = {
  host: {
    ref: 'request.payment',
    attribute: {
      name: 'service_fee',
      label: '服务费',
      meaning: '订单服务费',
      valueType: 'int',
    },
  },
  context: {
    id: 'context.calculation',
    name: 'Fee Calculation',
    label: '计费领域',
  },
  calculator: {
    id: 'thing.calculator',
    name: 'Fee Calculator',
    label: '服务费计算器',
  },
  rule: {
    id: 'rule.fee',
    label: '费用计算',
    description: '根据申请金额计算',
    expression: 'host.requested_minor_units',
    resultType: 'int',
  },
} as const;

const model = () => {
  const document = createProcurementModel();
  document.entities.push(
    {
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: 'context.external',
      name: 'External Contract',
      label: '外部合同',
    },
    {
      type: 'entity',
      category: 'role',
      kind: 'context',
      id: 'role.external',
      name: 'External Provider',
      label: '外部提供方',
      contextRef: 'context.procurement',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      id: 'confirmation.external',
      name: 'External Confirmation',
      label: '外部确认',
      contextRef: 'context.external',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_request',
      id: 'request.free',
      name: 'Free Request',
      label: '待归属请求',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      id: 'confirmation.free',
      name: 'Free Confirmation',
      label: '待归属确认',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: 'evidence.unpaired',
      name: 'Unpaired Evidence',
      label: '待配对凭证',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'rfp',
      id: 'rfp.sale',
      name: 'Sales Request',
      label: '购货询价',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'proposal',
      id: 'proposal.sale',
      name: 'Sales Proposal',
      label: '购货报价',
    },
  );
  document.relationships.push(
    {
      type: 'relationship',
      kind: 'references',
      id: 'relation.external',
      sourceRef: 'confirmation.payment',
      targetRef: 'confirmation.external',
      label: '跨合同引用',
    },
    {
      type: 'relationship',
      kind: 'references',
      id: 'relation.unassigned',
      sourceRef: 'confirmation.free',
      targetRef: 'request.free',
      label: '待归属履约对',
    },
  );
  document.stories.push(story, {
    ...story,
    id: 'signing',
    title: '独立签约',
    steps: [
      sign,
      { ...sign, id: 'second-sign', sequence: 2, activity: '复查' },
    ],
  });
  return document;
};

type ParityCases = {
  [Name in DualChannelOperatorName]: {
    valid: DualOperatorCommand<Name>['input'];
    invalid: DualOperatorCommand<Name>['input'];
  };
};

const cases = {
  rename_entity: {
    valid: {
      entityId: 'request.payment',
      field: 'label',
      value: '  新付款请求  ',
    },
    invalid: { entityId: missing, field: 'label', value: '不存在' },
  },
  rename_relationship: {
    valid: { relationshipId: 'relation.external', label: '外部支持' },
    invalid: { relationshipId: missing, label: '不存在' },
  },
  delete_entities: {
    valid: {
      entityIds: ['party.buyer-agent', 'party.seller-sales'],
      cascade: true,
    },
    invalid: { entityIds: ['role.buyer', 'party.seller-sales'], cascade: true },
  },
  delete_relationship: {
    valid: { relationshipId: 'relation.external' },
    invalid: { relationshipId: missing },
  },
  update_relationship_cardinality: {
    valid: {
      relationshipId: 'relation.external',
      end: 'source',
      cardinality: { min: 0, max: 'many' },
    },
    invalid: {
      relationshipId: 'relation.buyer-agent-plays-buyer',
      end: 'target',
      cardinality: { min: 1, max: 1 },
    },
  },
  rebind_responsible_role: {
    valid: { evidenceRef: 'confirmation.payment' },
    invalid: {
      evidenceRef: 'confirmation.payment',
      responsibleRoleRef: 'role.external',
    },
  },
  expand_context_role: {
    valid: { contextRoleId: 'role.external' },
    invalid: { contextRoleId: 'role.buyer' },
  },
  split_evidence_to_pair: {
    valid: {
      evidenceRef: 'evidence.unpaired',
      request: {
        mode: 'create',
        id: 'request.new',
        name: 'New Request',
        label: '新请求',
      },
    },
    invalid: {
      evidenceRef: 'proposal.sale',
      request: { mode: 'reuse', ref: 'request.free' },
    },
  },
  link_proposal_to_rfp: {
    valid: { proposalRef: 'proposal.sale', rfpRef: 'rfp.sale' },
    invalid: { proposalRef: 'proposal.sale', rfpRef: 'contract.procurement' },
  },
  identify_subject_matter: {
    valid: {
      evidenceRefs: ['proposal.sale'],
      subjectMatter: { mode: 'reuse', ref: 'thing.product' },
    },
    invalid: {
      evidenceRefs: ['proposal.sale'],
      subjectMatter: { mode: 'reuse', ref: 'role.buyer' },
    },
  },
  bind_party_role: {
    valid: {
      contextRef: 'context.external',
      partyRole: {
        mode: 'create',
        id: 'role.outside',
        name: 'Outside Party',
        label: '外部当事人',
      },
    },
    invalid: {
      contextRef: 'context.external',
      partyRole: { mode: 'reuse', ref: 'role.seller' },
    },
  },
  bind_boundary_role: {
    valid: {
      evidenceRef: 'confirmation.payment',
      boundaryRoleRef: 'role.external',
    },
    invalid: {
      evidenceRef: 'confirmation.external',
      boundaryRoleRef: 'role.external',
    },
  },
  link_cross_context_evidence: {
    valid: {
      sourceRef: 'confirmation.external',
      targetRef: 'confirmation.payment',
    },
    invalid: {
      sourceRef: 'confirmation.payment',
      targetRef: 'request.payment',
    },
  },
  assign_fulfillment_context: {
    valid: { requestRef: 'request.free', contextRef: 'context.external' },
    invalid: { requestRef: 'request.payment', contextRef: 'context.external' },
  },
  roleify_and_invert_dependency: {
    valid: {
      targetConfirmationRef: 'confirmation.payment',
      providerConfirmationRef: 'confirmation.external',
      socket: { mode: 'auto' },
    },
    invalid: {
      targetConfirmationRef: 'confirmation.payment',
      providerConfirmationRef: 'request.payment',
      socket: { mode: 'auto' },
    },
  },
  isolate_domain_calculator: {
    valid: calculator,
    invalid: { ...calculator, host: { ...calculator.host, ref: missing } },
  },
  bind_key_data_source: {
    valid: {
      evidenceRef: 'request.payment',
      attribute: 'requested_minor_units',
      decision: { kind: 'expression', expression: 'procurement.quantity' },
    },
    invalid: {
      evidenceRef: 'request.payment',
      attribute: 'requested_minor_units',
      decision: {
        kind: 'expression',
        expression: 'self.requested_minor_units',
      },
    },
  },
  record_breach_outcome: {
    valid: {
      requestRef: 'request.payment',
      condition: '付款逾期',
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'arbitration',
        handoff: clearance,
      },
    },
    invalid: {
      requestRef: 'confirmation.payment',
      condition: '付款逾期',
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'arbitration',
        handoff: clearance,
      },
    },
  },
  upsert_story_step: {
    valid: { storyId: story.id, step: { ...sign, activity: '复核签署' } },
    invalid: { storyId: story.id, step: { ...sign, actorRef: missing } },
  },
  reorder_story_steps: {
    valid: { storyId: 'signing', stepIds: ['second-sign', 'sign'] },
    invalid: { storyId: 'signing', stepIds: ['sign', 'sign'] },
  },
  remove_story_step: {
    valid: { storyId: story.id, stepId: 'confirm' },
    invalid: { storyId: story.id, stepId: 'sign' },
  },
  replace_story: {
    valid: { story: { ...story, title: '正在付款' } },
    invalid: { story: { ...story, id: missing } },
  },
  delete_story: {
    valid: { storyId: story.id },
    invalid: { storyId: missing },
  },
  create_scenario: {
    valid: { title: '首次签署', steps: [sign] },
    invalid: { title: story.title, steps: [sign] },
  },
  copy_scenario: {
    valid: { storyId: story.id, title: '付款复核' },
    invalid: { storyId: story.id, title: story.title },
  },
} satisfies ParityCases;

const errorCodeOf = (error: unknown): string | undefined => {
  if (error instanceof ModelMutationError) return error.code;
  if (error instanceof DomainModelValidationError) return error.issues[0]?.code;
  if (error instanceof ZodError) return error.issues[0]?.code;
  throw error;
};

it('has valid and invalid cases for every dual-channel operator', () => {
  expect(Object.keys(cases).sort()).toEqual(
    Object.values(MODEL_OPERATORS)
      .filter(({ channel }) => channel === 'dual')
      .map(({ name }) => name)
      .sort(),
  );
});

it('auto roleification reuses the provider role on repeated calls', async () => {
  const session = createModelSession({ document: model() });
  const input = cases.roleify_and_invert_dependency.valid;
  const { transaction } = session.dispatch({
    operator: 'roleify_and_invert_dependency',
    input,
  });
  expect(transaction?.createdIds).toContain('role.confirmation-external');
  const after = session.getDocument();
  const applyModelPatch = vi.fn();
  const tools = createModelTools(
    { loadDocument: async () => after, applyModelPatch },
    'mcp',
  );
  const tool = tools.find(
    ({ name }) => name === 'roleify_and_invert_dependency',
  );
  if (!tool) throw new Error('Missing roleification tool');
  expect(await tool.run(input)).toMatchObject({ value: { createdIds: [] } });
  expect(applyModelPatch).not.toHaveBeenCalled();
  expect(session.getDocument()).toBe(after);
});

describe.each(['agent', 'mcp'] satisfies ExternalOperatorSource[])(
  '%s and UI use the same operator contract',
  (source) => {
    it.each(Object.entries(cases))(
      '%s validates, commits and undoes the same document',
      async (operator, input) => {
        const base = model();
        const ui = createModelSession({ document: base });
        const external = createModelSession({
          document: structuredClone(base),
        });
        const loadDocument = vi.fn(async () => external.getDocument());
        const applyModelPatch = vi.fn(
          (patch: ModelPatchRequest): Promise<ModelPatchResult> => {
            const { transaction } = prepareCommittedTransaction(
              external.getDocument(),
              patch,
              source,
            );
            if (!transaction)
              throw new Error('The valid case must change the model');
            external.applyCommittedTransaction(transaction);
            expect(transaction).toMatchObject({
              operator,
              source,
              rationale: uiTransaction?.rationale,
              affectedIds: uiTransaction?.affectedIds,
              createdIds: uiTransaction?.createdIds,
            });
            return Promise.resolve({
              success: true,
              appliedCommands: [transaction.operator],
              createdIds: transaction.createdIds,
            });
          },
        );
        const tool = createModelTools(
          { loadDocument, applyModelPatch },
          source,
        ).find(({ name }) => name === operator);
        if (!tool) throw new Error(`Missing tool ${operator}`);

        const malformed = { unexpected: true };
        expect(() =>
          ui.dispatch({
            operator,
            input: malformed,
          } as unknown as DualOperatorCommand),
        ).toThrow(ZodError);
        await expect(tool.run(malformed)).rejects.toThrow(ZodError);
        expect(loadDocument).not.toHaveBeenCalled();

        const rejected = {
          operator,
          input: input.invalid,
        } as DualOperatorCommand;
        let code: string | undefined;
        try {
          ui.dispatch(rejected);
        } catch (error) {
          code = errorCodeOf(error);
        }
        expect(code).toBeDefined();
        // Domain guard failures are reported as structured tool errors.
        expect(await tool.run(rejected.input)).toMatchObject({
          isError: true,
          value: { code },
        });
        expect(applyModelPatch).not.toHaveBeenCalled();
        expect(ui.canUndo()).toBe(false);
        expect(external.canUndo()).toBe(false);

        const { transaction: uiTransaction } = ui.dispatch({
          operator,
          input: input.valid,
        } as DualOperatorCommand);
        expect(uiTransaction).not.toBeNull();
        expect(await tool.run(input.valid)).toMatchObject({
          value: { success: true },
        });
        expect(applyModelPatch).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({
            operator,
            patches: [
              { op: 'test', path: '', value: base },
              ...uiTransaction!.patches,
            ],
          }),
        );
        expect(JSON.stringify(ui.getDocument())).toBe(
          JSON.stringify(external.getDocument()),
        );
        expect(ui.undo()).toBe(true);
        expect(external.undo()).toBe(true);
        expect(ui.getDocument()).toEqual(base);
        expect(external.getDocument()).toEqual(base);
      },
    );
  },
);
