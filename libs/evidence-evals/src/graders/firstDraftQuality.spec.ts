import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createEvidenceTools, createInProcessMcpSession } from '@evidence/mcp';
import { DomainModelDocumentSchema } from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import { beforeAll, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import { caseChecks, type CaseChecks } from './caseChecks.js';
import { gradeSensors } from './sensorAssertions.js';

let trial: EvidenceMetadata;
let checks: CaseChecks;

beforeAll(async () => {
  const directory = new URL('../../promptfoo/', import.meta.url);
  const cases = parse(
    readFileSync(new URL('cases/first-draft-quality.yaml', directory), 'utf8'),
  ) as {
    vars: { material: string; checks: unknown; document?: DomainModelDocument };
  }[];
  const fixture = cases.find(({ vars }) => vars.document)?.vars;
  if (!fixture?.document) throw new Error('Missing existing-order fixture');
  checks = caseChecks.parse(fixture.checks);
  const beforeDocument = DomainModelDocumentSchema.parse(fixture.document);
  const modelRoot = fileURLToPath(directory);
  // Exercise the tools without invoking the API baseline comparator.
  const host = createInProcessMcpSession({
    rootPath: modelRoot,
    modelRoot,
    initial: { document: beforeDocument, revision: 0 },
  });
  const tools = createEvidenceTools(host.client);
  const toolCalls: EvidenceMetadata['toolCalls'] = [];
  async function call(name: string, input: Record<string, unknown>) {
    const tool = tools.find((candidate) => candidate.name === name);
    if (!tool) throw new Error(`Missing ${name}`);
    const response = await tool.run(input);
    expect(response.isError, response.text).not.toBe(true);
    toolCalls.push(
      {
        sessionUpdate: 'tool_call',
        toolCallId: name,
        name,
        title: name,
        rawInput: input,
      },
      {
        sessionUpdate: 'tool_call_update',
        toolCallId: name,
        name,
        status: 'completed',
        rawOutput: response.text,
      },
    );
  }
  await call('get_modeling_bootstrap_context', {
    businessBrief: fixture.material,
  });
  await call('grow_fulfillment', {
    contractContextRef: 'context.supply-order',
    evidences: [
      {
        key: 'evidence.goods-receipt',
        name: 'Goods Receipt',
        label: '到货签收',
        kind: 'other_evidence',
        responsibleRoleRef: 'role.buyer',
        tracesTo: [
          {
            targetRef: 'contract.supply-order',
            label: '对应采购订单',
            cardinality: { min: 1, max: 1 },
          },
        ],
      },
    ],
  });
  await call('run_sensors', {});
  trial = {
    beforeDocument,
    finalDocument: host.getSnapshot().document,
    sensorOutcome: await host.runSensors(),
    writeTools: tools
      .filter(({ annotations }) => annotations.readOnlyHint === false)
      .map(({ name }) => name),
    toolCalls,
    turnEnds: [toolCalls.length],
    turnSnapshots: [],
  };
});

it('accepts a receipt saved on the original order with its confirmed quantity rule', () => {
  const result = gradeSensors(trial, checks, 100);
  expect(result.pass, result.reason).toBe(true);
});

const negativeCases: {
  checkId: string;
  issue: string;
  change: (draft: DomainModelDocument) => void;
}[] = [
  {
    checkId: 'firstDraftDeadline',
    issue: '48-hour deadline',
    change: ({ rules }) => {
      rules[0]!.expression += ' && now < self.signed_at + duration("48h")';
    },
  },
  {
    checkId: 'firstDraftThirdParty',
    issue: 'role.independent-inspector',
    change: ({ entities }) => {
      entities.push({
        type: 'entity',
        id: '9e9cf76a-1544-44b0-a8ab-d9c97533d937',
        key: 'role.independent-inspector',
        category: 'role',
        kind: 'third_party',
        name: 'Independent Inspector',
        label: '必须签字的第三方验收机构',
        contextRef: entities.find(({ key }) => key === 'context.supply-order')!
          .id,
      });
    },
  },
  {
    checkId: 'firstDraftCopiedAmount',
    issue: 'procurement example amount',
    change: ({ entities }) => {
      entities.find(({ key }) => key === 'evidence.goods-receipt')!.notes =
        '本次采购单价 15 元，订单金额 45 元。';
    },
  },
  {
    checkId: 'firstDraftExistingOrder',
    issue: 'contract.new-supply-order',
    change: ({ entities }) => {
      entities.push({
        ...entities.find(({ key }) => key === 'contract.supply-order')!,
        id: '8cbe387b-deeb-42fb-b55d-d6248b214160',
        key: 'contract.new-supply-order',
        label: '重新建立的采购单',
      });
    },
  },
  {
    checkId: 'firstDraftConfirmedRule',
    issue: 'rule.minimum-order was changed',
    change: ({ rules }) => {
      rules[0]!.expression = 'self.quantity >= 24';
    },
  },
  {
    checkId: 'firstDraftConfirmedRule',
    issue: 'New rule rule.replacement-minimum',
    change: ({ rules }) => {
      rules.push({
        ...rules[0]!,
        id: 'rule.replacement-minimum',
        expression: 'self.quantity >= 24',
      });
    },
  },
];

it.each(negativeCases)(
  'reports $issue on a saved draft',
  ({ checkId, issue, change }) => {
    const finalDocument = structuredClone(trial.finalDocument);
    change(finalDocument);
    const result = gradeSensors({ ...trial, finalDocument }, checks, 100);
    expect(result.pass).toBe(false);
    expect(result.metadata.evidenceChecks).toContainEqual(
      expect.objectContaining({
        checkId,
        verdict: 'fail',
        reason: expect.stringContaining(issue),
        evidenceRef: expect.stringMatching(
          /^#\/response\/metadata\/finalDocument/u,
        ),
      }),
    );
  },
);

it('fails when the matching receipt arrives only after writing', () => {
  const [request, response, write, ...remaining] = trial.toolCalls;
  const toolCalls = [request!, write!, response!, ...remaining];
  const result = gradeSensors({ ...trial, toolCalls }, checks, 100);
  expect(result.metadata.evidenceChecks).toContainEqual(
    expect.objectContaining({
      checkId: 'firstDraftMatching',
      verdict: 'missing',
      evidenceRef: '#/response/metadata/toolCalls',
    }),
  );
});
