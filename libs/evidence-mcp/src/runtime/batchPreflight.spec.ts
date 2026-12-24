import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { executeOperator, type OperatorCommand } from '@evidence/model-session';
import { operatorContracts } from '@evidence/model-session/contracts';
import { describe, expect, it } from 'vitest';
import { createEvidenceTools, TOOL_NAMES } from '../server/toolset.js';
import { createInProcessMcpSession } from './inProcessMcpSession.js';

const asset = (suffix: string) => ({
  key: `thing.${suffix}`,
  label: suffix,
  kind: 'thing' as const,
});
const domain = {
  context: { key: 'context.assets', label: '资产' },
  participants: [asset('warehouse'), asset('equipment')],
};
const contract = (key: string) => ({
  key: `context.${key}`,
  label: key,
  roles: [
    { key: `role.${key}-buyer`, label: '采购方' },
    { key: `role.${key}-seller`, label: '供应方' },
  ],
  contractEvidence: { key: `contract.${key}`, label: '采购合同' },
});
const contracts = () =>
  executeOperator(createEmptyDomainModel(), {
    operator: 'grow_contract',
    input: { contracts: [contract('parts'), contract('service')] },
  }).document;
const channel = {
  key: 'context.quote',
  label: '报价渠道',
  roles: [{ key: 'role.sales', label: '销售' }],
  evidences: [
    {
      key: 'evidence.quote',
      label: '报价单',
      kind: 'proposal',
      responsibleRoleRef: 'role.sales',
    },
  ],
};
const rule = {
  type: 'rule',
  kind: 'precondition',
  id: 'rule.verified',
  label: '核对前置条件',
  description: '由模型提供核对结果。',
  bindings: { verified: { type: 'bool' } },
  expression: 'verified',
  resultType: 'bool',
  trigger: { event: 'before_write', subjectRef: 'thing.warehouse' },
};

function setup(document: DomainModelDocument) {
  const session = createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    initial: { document, revision: 4 },
  });
  const tools = createEvidenceTools(session.client);
  const tool = (name: string) =>
    tools.find((candidate) => candidate.name === name)!;
  const preflight = tool(TOOL_NAMES.batchPreflight);
  return { session, tool, preflight };
}

const failures = [
  {
    name: 'duplicate key in one domain batch',
    operator: 'grow_domain',
    input: {
      ...domain,
      participants: [asset('warehouse'), asset('warehouse')],
    },
    diagnostic: {
      code: 'key.duplicate',
      objectRef: 'thing.warehouse',
      contextRef: 'context.assets',
      inputPath: ['participants', 1, 'key'],
    },
  },
  {
    name: 'ambiguous aggregate parent',
    operator: 'grow_domain',
    input: {
      context: {
        ...domain.context,
        rootRefs: ['thing.warehouse', 'thing.equipment'],
      },
      participants: [
        ...domain.participants,
        {
          ...asset('part'),
          tracesTo: [
            { targetRef: 'thing.warehouse' },
            { targetRef: 'thing.equipment' },
          ],
        },
      ],
    },
    diagnostic: {
      code: 'entity.domainHierarchy.ambiguousParent',
      objectRef: 'thing.part',
      contextRef: 'context.assets',
      inputPath: ['participants', 2, 'tracesTo'],
      candidates: ['thing.equipment', 'thing.warehouse'],
    },
  },
  {
    name: 'role from another contract',
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: 'context.parts',
      evidences: [
        {
          key: 'evidence.affidavit',
          label: '证明',
          kind: 'other_evidence',
          responsibleRoleRef: 'role.service-seller',
        },
      ],
    },
    diagnostic: {
      code: 'entity.responsibleRole.foreign',
      objectRef: 'evidence.affidavit',
      contextRef: 'context.parts',
      inputPath: ['evidences', 0, 'responsibleRoleRef'],
      candidates: ['role.parts-buyer', 'role.parts-seller'],
    },
    fixture: contracts,
  },
  {
    name: 'ineligible role when the opposite contract party is inferred',
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: 'context.parts',
      fulfillmentPairs: [
        {
          request: {
            key: 'request.receive',
            label: '申请收货',
            deadlineMeaning: '约定到货日',
          },
          result: {
            kind: 'confirmation',
            key: 'evidence.received',
            label: '确认收货',
            responsibleRoleRef: 'role.service-seller',
          },
        },
      ],
    },
    diagnostic: {
      code: 'context.responsibility',
      objectRef: 'evidence.received',
      contextRef: 'context.parts',
      inputPath: ['fulfillmentPairs', 0, 'result', 'responsibleRoleRef'],
      candidates: ['role.parts-buyer', 'role.parts-seller'],
    },
    fixture: contracts,
  },
  {
    name: 'illegal reference across contract and channel',
    operator: 'grow_contract',
    input: {
      preContract: channel,
      domainParticipants: [asset('part')],
      contracts: [
        {
          ...contract('parts'),
          contractEvidence: {
            ...contract('parts').contractEvidence,
            tracesTo: [{ targetRef: 'evidence.quote' }],
          },
        },
      ],
    },
    diagnostic: {
      code: 'relationship.references.crossContext',
      objectRef: 'contract.parts',
      contextRef: 'context.parts',
      inputPath: [
        'contracts',
        0,
        'contractEvidence',
        'tracesTo',
        0,
        'targetRef',
      ],
      candidates: ['thing.part'],
    },
  },
  {
    name: 'rule binding with no source',
    operator: 'grow_domain',
    input: {
      ...domain,
      context: {
        ...domain.context,
        rootRefs: domain.participants.map(({ key }) => key),
      },
      rules: [rule],
    },
    diagnostic: {
      code: 'rule.binding.noSource',
      objectRef: 'rule.verified',
      contextRef: 'context.assets',
      inputPath: ['rules', 0, 'bindings', 'verified'],
    },
  },
] as const;

describe('batch preflight and commit parity', () => {
  it.each(failures)(
    'locates $name using production validation',
    async ({ operator, input, diagnostic, ...entry }) => {
      const document =
        'fixture' in entry ? entry.fixture() : createEmptyDomainModel();
      const { session, tool, preflight } = setup(document);
      const before = session.getSnapshot();
      const proposed = await preflight.run({ operator, input });
      expect(proposed.isError).toBe(true);
      expect(proposed.value).toMatchObject({
        status: 'rejected',
        revision: 4,
        authorized: false,
        diagnostic: { ...diagnostic, requiredAction: expect.any(String) },
      });
      expect(session.getSnapshot()).toEqual(before);
      if (
        !proposed.value ||
        typeof proposed.value !== 'object' ||
        !('diagnostic' in proposed.value)
      )
        throw new Error('No preflight diagnostic');
      const submitted = await tool(operator).run(input);
      expect(submitted.isError).toBe(true);
      expect(submitted.text).toContain(
        JSON.stringify(proposed.value.diagnostic),
      );
      expect(submitted.value).toMatchObject({
        success: false,
        code: diagnostic.code,
        diagnostic: proposed.value.diagnostic,
      });
      const withDifferentRationale = session.commitPatch(
        {
          operator,
          rationale: '另一段自然语言说明',
          command: {
            operator,
            input: operatorContracts[operator].inputSchema.parse(input),
          } as OperatorCommand,
          baseline: document,
        },
        4,
      ).result;
      expect(withDifferentRationale).toMatchObject({
        success: false,
        diagnostic: proposed.value.diagnostic,
      });
      expect(session.getSnapshot()).toEqual(before);
    },
  );

  it('retains the offending input path but redacts raw model validation details', async () => {
    const { session, preflight, tool } = setup(createProcurementModel());
    for (const field of ['id', 'signed_at']) {
      const story = createPaymentStory();
      story.steps[0]!.values = { quantity: 1, [field]: 'private-value' };
      const operator = 'upsert_stories';
      const input = { stories: [{ kind: 'fulfillment', story }] };
      for (const result of [
        await preflight.run({ operator, input }),
        await tool(operator).run(input),
      ]) {
        expect(result.isError).toBe(true);
        expect(result.value).toMatchObject({
          error: 'OPERATION_FAILED',
          diagnostic: {
            code: 'story.value',
            inputPath: ['stories', 0, 'story', 'steps', 0, 'values', field],
          },
        });
        expect(result.text).not.toMatch(/private-value|domain model issue/);
      }
    }
    expect(session.getSnapshot()).toMatchObject({ revision: 4, history: [] });
  });

  it('validates repaired same-batch references without persisting, then saves with production identities', async () => {
    const { session, tool, preflight } = setup(createEmptyDomainModel());
    const before = session.getSnapshot();
    const input = {
      ...domain,
      participants: [
        domain.participants[0],
        {
          ...domain.participants[1],
          tracesTo: [{ targetRef: 'thing.warehouse' }],
        },
      ],
    };
    expect(preflight.annotations.readOnlyHint).toBe(true);
    expect(
      (
        await preflight.run({
          operator: 'grow_domain',
          input: failures[0].input,
        })
      ).value,
    ).toMatchObject({
      status: 'rejected',
      diagnostic: { code: 'key.duplicate' },
    });
    expect(
      (await preflight.run({ operator: 'grow_domain', input })).value,
    ).toEqual({ status: 'valid', revision: 4, authorized: false });
    expect(session.getSnapshot()).toEqual(before);
    expect((await tool('grow_domain').run(input)).value).toMatchObject({
      saveStatus: 'saved',
      revision: 5,
    });
    const { document, history } = session.getSnapshot();
    const source = document.entities.find(
      ({ key }) => key === 'thing.equipment',
    );
    const target = document.entities.find(
      ({ key }) => key === 'thing.warehouse',
    );
    expect(source?.id).toBeDefined();
    expect(target?.id).toBeDefined();
    expect(document.relationships).toContainEqual(
      expect.objectContaining({ sourceRef: source!.id, targetRef: target!.id }),
    );
    expect(history).toHaveLength(1);
  });

  it('cannot reuse preflight after another commit claims the key', async () => {
    const { session, tool, preflight } = setup(createEmptyDomainModel());
    const { document } = session.getSnapshot();
    const input = { ...domain, participants: [domain.participants[0]] };
    expect(
      (await preflight.run({ operator: 'grow_domain', input })).value,
    ).toMatchObject({ status: 'valid' });
    await tool('grow_domain').run(input);
    expect(
      session.commitPatch(
        {
          operator: 'grow_domain',
          rationale: '旧计划',
          command: { operator: 'grow_domain', input },
          baseline: document,
        },
        5,
      ).result,
    ).toMatchObject({ success: false, code: 'transaction.stale' });
    expect((await tool('grow_domain').run(input)).value).toMatchObject({
      success: false,
      code: 'key.duplicate',
    });
    expect(session.getSnapshot()).toMatchObject({
      revision: 5,
      history: [expect.anything()],
    });
  });
});
