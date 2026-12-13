import { buildFmCheckReport, evaluateFmCheckContract } from './fmCheck.js';
import { fileURLToPath } from 'node:url';
import {
  EVIDENCE_KINDS,
  createEmptyDomainModel,
  evidenceTimeRolesOf,
  isContractEntity,
  isFulfillmentRequest,
  canonicalTimeAttributeName,
  type EvidenceEntityAST,
} from '@evidence/schema';

import { readModelRoot } from '../../tests/support/modelRoot.js';
import { contractModel, link } from '../testing/contractContexts.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import {
  ScopeSelectionError,
  completenessGaps,
  completenessFindings,
  completenessIssues,
  fulfillmentResults,
  referencesOf,
  selectScope,
} from './scope.js';

const fixture = (name: string): string =>
  fileURLToPath(
    new URL(`../../tests/fixtures/models/${name}`, import.meta.url),
  );

const load = async (name: string) => {
  const { document } = await readModelRoot(fixture(name));

  return { document };
};

describe('model hand-off report', () => {
  it('accepts static completeness without claiming to have executed backend tests', async () => {
    const { document } = await load('valid-traceable-subscription');
    const scopeRefs = ['96f16a76-8ee3-583d-a94a-b482dd97066e'];
    const { report, selected } = buildFmCheckReport({
      model: document,
      scopeRefs,
    });
    expect(report.valid).toBe(true);
    expect(report).not.toHaveProperty('simulationPassed');
    expect(selected).toEqual(selectScope(document, scopeRefs));
    const options = { requireComplete: true, requiredScopes: scopeRefs };
    expect(evaluateFmCheckContract(report, options).valid).toBe(true);
    expect(
      evaluateFmCheckContract({ ...report, complete: null }, options).valid,
    ).toBe(false);
  });
  it('never treats test example refs or raw input Ref keys as model scope edges', () => {
    expect([
      ...referencesOf({
        contextRef: '273f45e2-368e-5c4d-a68b-589428ed9214',
        values: { contextRef: 'context.unrelated' },
        inputs: { contractRef: 'contract.foreign' },
      }),
    ]).toEqual(['273f45e2-368e-5c4d-a68b-589428ed9214']);
  });
});

describe('referencesOf', () => {
  it('collects endpoints, rule bindings and instance basis', () => {
    expect(
      [
        ...referencesOf({
          sourceRef: 'a',
          targetRef: 'b',
          bindings: { x: { ref: 'c' }, y: { targetRefs: ['d'] } },
          basedOn: ['e'],
          nested: { entityRef: 'f' },
        }),
      ].sort(),
    ).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });
});

describe('selectScope', () => {
  it('keeps rehearsal-only bindings but excludes journeys with out-of-scope providers', async () => {
    const { document } = await load(
      'multi-context-procurement/.evidence/model',
    );
    const channel = document.stories.find(
      (story) => story.id === 'procurement-signing-ctx-sourcing',
    )!;
    const root = {
      ...channel,
      id: 'retry',
      prerequisites: [{ storyId: channel.id }],
    };
    document.stories.push(root);
    const rehearsal = {
      type: 'journey' as const,
      id: 'rehearsal',
      title: '重新询价',
      rootStoryId: root.id,
      prerequisiteBindings: [
        { targetRef: channel.id, instanceOverrides: { label: '重试' } },
      ],
      roleBindings: [],
    };
    document.journeys.push(rehearsal, {
      ...rehearsal,
      id: 'outside',
      prerequisiteBindings: [
        { targetRef: channel.id, providerStoryId: 'happy-path' },
      ],
    });
    expect(selectScope(document, [channel.primaryContextRef]).journeys).toEqual(
      [rehearsal],
    );
  });
  it('keeps the selected Contract Context and what it really needs', async () => {
    const { document } = await load('valid-traceable-subscription');
    const scoped = selectScope(document, [
      '96f16a76-8ee3-583d-a94a-b482dd97066e',
    ]);
    const contextIds = scoped.entities
      .filter((entity) => entity.category === 'context')
      .map((entity) => entity.id)
      .sort();

    // The requested scope resolves to two Contexts: the Domain Context the
    // contract depends on comes along.
    expect(contextIds).toEqual([
      '96f16a76-8ee3-583d-a94a-b482dd97066e',
      'e1a5b7f7-6f7a-5fd6-b3e6-87641c3a971a',
    ]);
    expect(scoped.manifest.entryContextRefs).toEqual([
      '96f16a76-8ee3-583d-a94a-b482dd97066e',
    ]);
    expect(scoped.entities.every((entity) => entity.id.startsWith(''))).toBe(
      true,
    );
  });

  it('selects a signing channel independently without pulling its citing contracts', async () => {
    const { document } = await load(
      'multi-context-procurement/.evidence/model',
    );
    const channelId = '0af03ba9-e29b-5f67-b4b7-36f434f17a5c';
    const scoped = selectScope(document, [channelId]);
    expect(scoped.entities.some(({ id }) => id === channelId)).toBe(true);
    expect(scoped.entities.filter(({ kind }) => kind === 'contract')).toEqual(
      [],
    );
  });

  it('keeps a multi-round channel and its subject when selecting a signing contract', async () => {
    const { document } = await load(
      'multi-context-procurement/.evidence/model',
    );
    const first = document.entities.find(
      (entity): entity is EvidenceEntityAST =>
        entity.category === 'evidence' && entity.kind === 'rfp',
    )!;
    const proposal = document.entities.find(({ kind }) => kind === 'proposal')!;
    const contract = document.entities.find(
      (entity) =>
        entity.kind === 'contract' &&
        document.relationships.some(
          (edge) =>
            edge.sourceRef === entity.id && edge.targetRef === proposal.id,
        ),
    )!;
    const counter = {
      ...first,
      id: 'db42d2b2-6942-5761-8c9f-6592d2a2b44b',
      key: 'rfp.counter-inquiry',
    };
    document.entities.push(counter);
    const signing = document.relationships.find(
      (edge) =>
        edge.sourceRef === contract.id && edge.targetRef === proposal.id,
    )!;
    signing.targetRef = counter.id;
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.counter-proposal',
      sourceRef: counter.id,
      targetRef: proposal.id,
      label: '回应上一轮',
    });
    if (contract.category !== 'evidence') throw new Error('Missing contract');
    const subject = document.entities.find(({ kind }) => kind === 'thing')!;
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.channel-subject',
      sourceRef: first.id,
      targetRef: subject.id,
      label: '询价标的物',
    });
    const scoped = selectScope(document, [contract.contextRef!]);
    expect(scoped.entities.map(({ id }) => id)).toEqual(
      expect.arrayContaining([first.id, proposal.id, counter.id, subject.id]),
    );
    expect(
      completenessIssues(scoped).some((issue) =>
        /channel entry|negotiation round/u.test(issue),
      ),
    ).toBe(false);
    scoped.relationships = scoped.relationships.filter(
      ({ id }) => id !== 'relation.channel-subject',
    );
    expect(completenessIssues(scoped)).toContain(
      `${first.id}: channel entry requires a subject Thing reference or subjectMatter: service`,
    );
  });

  it('refuses a non-context entity and a duplicated scope', async () => {
    const { document } = await load('valid-traceable-subscription');

    expect(() => selectScope(document, [])).toThrow(ScopeSelectionError);
    expect(() =>
      selectScope(document, [
        '96f16a76-8ee3-583d-a94a-b482dd97066e',
        '96f16a76-8ee3-583d-a94a-b482dd97066e',
      ]),
    ).toThrow(/distinct/);
    expect(() =>
      selectScope(document, ['b86e524f-0b1c-5b11-869f-565831880bf2']),
    ).toThrow(/must be an independent Context/);
  });

  it('drops objects outside the scope', async () => {
    const { document } = await load('valid-traceable-subscription');
    const scoped = selectScope(document, [
      '96f16a76-8ee3-583d-a94a-b482dd97066e',
    ]);

    expect(scoped.rules.map((rule) => rule.id)).toEqual(
      expect.arrayContaining(['rule.content-payment-completed']),
    );
    expect(scoped.rules.length).toBeLessThanOrEqual(document.rules.length);
  });
});

describe('completenessGaps', () => {
  it.each([
    ['breach_compensation', false],
    ['breach_compensation', true],
    ['escalation', false],
    ['escalation', true],
  ] as const)(
    'retains a direct %s receipt without traversing a secondary exception edge (reversed: %s)',
    (flowKind, reverse) => {
      const model = createProcurementModel();
      model.rules = [];
      const receipt = model.entities.find(
        ({ id }) => id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      )!;
      model.entities.push(
        { ...receipt, id: 'ccc27bf1-719b-5649-a106-b4000f5f7cb9' },
        { ...receipt, id: '66b7d037-dbde-5406-afdf-83a5815ae157' },
      );
      const requestId = '186b3e07-8be8-5cea-ad93-f899c416d066';
      const directlyCited = { ...link(receipt.id, requestId), flowKind };
      const secondary = [
        link('ccc27bf1-719b-5649-a106-b4000f5f7cb9', receipt.id),
        {
          ...link('66b7d037-dbde-5406-afdf-83a5815ae157', receipt.id),
          flowKind: 'escalation' as const,
        },
      ];
      model.relationships = [directlyCited, ...secondary];
      if (reverse) model.relationships.reverse();
      expect(
        fulfillmentResults(model, requestId).confirmations.map(({ id }) => id),
      ).toEqual([receipt.id, 'ccc27bf1-719b-5649-a106-b4000f5f7cb9']);
      model.relationships = secondary;
      expect(fulfillmentResults(model, requestId).confirmations).toEqual([]);
    },
  );

  it('follows primary confirmation chains from rule-bound results and accepts sockets only in the request direction', () => {
    const model = contractModel('local', 'foreign');
    const request: EvidenceEntityAST = {
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_request',
      id: '9c203eeb-aa55-5e88-a93f-c7e2d7c19537',
      key: 'bill',
      name: 'Payment Collection',
      label: '收款',
      contextRef: 'local',
    };
    const result: EvidenceEntityAST = {
      ...request,
      kind: 'fulfillment_confirmation',
      id: 'receipt',
    };
    model.entities.push(
      request,
      result,
      { ...result, id: 'posting' },
      { ...result, id: 'external', contextRef: 'foreign' },
    );
    model.relationships.push(
      link('local.socket', request.id),
      link(request.id, 'foreign.socket'),
      { ...link(request.id, 'local.socket'), flowKind: 'escalation' },
      link('posting', 'receipt'),
      link('receipt', 'posting'),
      link('external', 'posting'),
    );
    expect(fulfillmentResults(model, request.id)).toEqual({
      confirmations: [],
      roles: [],
    });
    model.relationships.push({
      ...link(request.id, 'local.socket'),
      flowKind: 'primary',
    });
    model.rules.push({
      type: 'rule',
      kind: 'completion',
      trigger: {
        event: 'on_emit',
        subjectRef: 'receipt',
        requestRef: request.id,
      },
      id: 'rule.post',
      label: '到账',
      description: '核对到账',
      contextRef: 'local',
      bindings: {
        bill: { ref: '9c203eeb-aa55-5e88-a93f-c7e2d7c19537' },
        receipt: { ref: 'receipt' },
      },
      expression: 'bill != null && receipt != null',
      resultType: 'bool',
    });
    expect(fulfillmentResults(model, request.id)).toMatchObject({
      confirmations: [{ id: 'posting' }, { id: 'receipt' }],
      roles: [{ id: 'local.socket' }],
    });
    expect(
      completenessFindings(model)
        .filter(({ message }) => message.includes('must be associated'))
        .map(({ entityRef }) => entityRef),
    ).toEqual(['external']);
    model.rules = [];
    expect(
      completenessFindings(model).some(
        ({ entityRef, message }) =>
          entityRef === request.id && message.includes('must be associated'),
      ),
    ).toBe(false);
  });

  it.each(EVIDENCE_KINDS)(
    'requires each canonical time before handing off %s',
    (kind) => {
      const model = createEmptyDomainModel();
      const entity: EvidenceEntityAST = {
        type: 'entity',
        category: 'evidence',
        kind,
        id: 'c9cfedf7-fbe5-5670-a2c7-5055f660708e',
        key: 'evidence.test',
        name: 'Test',
        label: '测试',
        attributes: [],
      };
      model.entities.push(entity);
      const timeFindings = () =>
        completenessFindings(model).filter(({ message }) =>
          message.includes('business time role'),
        );
      for (const timeRole of evidenceTimeRolesOf(entity)) {
        const name = canonicalTimeAttributeName(kind, timeRole)!;
        expect(timeFindings()).toContainEqual({
          entityRef: entity.id,
          message: expect.stringContaining(name),
        });
        entity.attributes!.push({
          name,
          timeRole,
          label: name,
          meaning: name,
          required: true,
          keyData: true,
          valueType: 'timestamp',
        });
      }
      expect(timeFindings()).toEqual([]);
      if (kind === 'fulfillment_request')
        expect(completenessIssues(model)).toContainEqual(
          expect.stringContaining(
            'at least one Fulfillment Confirmation or Evidence Role',
          ),
        );
    },
  );

  it('reports nothing for the golden fixture', async () => {
    const { document } = await load('valid-traceable-subscription');

    expect(completenessIssues(document)).toEqual([]);
    expect(completenessGaps(document, [])).toEqual([]);
  });

  it('reports a Contract Context without its primary Fulfillment', async () => {
    const { document } = await load('valid-traceable-subscription');
    const withoutRequests = {
      ...document,
      entities: document.entities.filter(
        (entity) =>
          entity.category !== 'evidence' ||
          entity.kind !== 'fulfillment_request',
      ),
    };

    expect(completenessGaps(withoutRequests, [])).toEqual(
      expect.arrayContaining([
        expect.stringContaining('requires its primary Fulfillment Request'),
      ]),
    );
  });

  it.each([0, 1])(
    'accepts Fulfillment Requests all held by Contract Party %i',
    async (party) => {
      const { document } = await load('valid-traceable-subscription');
      for (const contract of document.entities.filter(isContractEntity)) {
        const rightHolder = contract.roleRefs?.[party];
        expect(rightHolder).toBeDefined();
        for (const request of document.entities.filter(isFulfillmentRequest)) {
          if (request.contextRef === contract.contextRef) {
            request.responsibleRoleRef = rightHolder;
          }
        }
      }

      expect(completenessGaps(document, [])).toEqual([]);
    },
  );
});
