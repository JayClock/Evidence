import { buildFmCheckReport, evaluateFmCheckContract } from './fmCheck.js';
import { fileURLToPath } from 'node:url';
import {
  strictValidateDomainModel,
  isContractEntity,
  type EvidenceEntityAST,
  isFulfillmentRequest,
} from '@evidence/schema';

import { readModelRoot } from '../../tests/support/modelRoot.js';
import {
  ScopeSelectionError,
  completenessGaps,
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
    // Keep the contract story outside this isolated channel.
    document.relationships = document.relationships.filter(
      ({ kind }) => kind !== 'signs',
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
  it('keeps an observed story only where its observer roles are in scope', async () => {
    const { document } = await load(
      'multi-context-procurement/.evidence/model',
    );
    document.relationships = document.relationships.filter(
      ({ kind }) => kind !== 'signs',
    );
    const channel = document.stories.find(
      ({ id }) => id === 'procurement-signing-ctx-sourcing',
    )!;
    const contract = document.stories.find(({ id }) => id === 'happy-path')!;
    const observerRef = contract.steps[0]!.actorRef;
    const scope = [channel.primaryContextRef];
    const ids = (refs: string[]) =>
      selectScope(document, refs).stories.map(({ id }) => id);
    expect(ids(scope)).toContain(channel.id);
    channel.steps[0]!.observations = [
      {
        id: 'entry-unavailable',
        observerRef,
        requirement: 'unavailable',
        trigger: 'entry',
      },
    ];
    expect(ids(scope)).not.toContain(channel.id);
    expect(ids([...scope, contract.primaryContextRef])).toContain(channel.id);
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

  it('keeps contract scope independent from channels and follows signs from a channel', async () => {
    const { document } = await load(
      'multi-context-procurement/.evidence/model',
    );
    const signing = document.relationships.find(
      ({ kind }) => kind === 'signs',
    )!;
    const contract = document.entities.find(
      ({ id }) => id === signing.targetRef,
    )!;
    const proposal = document.entities.find(
      ({ id }) => id === signing.sourceRef,
    )!;
    if (!isContractEntity(contract) || proposal.category !== 'evidence')
      throw new Error('Missing signing endpoints');
    const standalone = selectScope(document, [contract.contextRef!]);
    expect(
      standalone.entities.some(({ id }) => id === proposal.contextRef),
    ).toBe(false);
    expect(standalone.relationships).not.toContainEqual(signing);
    const first = document.entities.find(
      (entity): entity is EvidenceEntityAST =>
        entity.category === 'evidence' && entity.kind === 'rfp',
    )!;
    const counter = {
      ...first,
      id: 'db42d2b2-6942-5761-8c9f-6592d2a2b44b',
      key: 'rfp.counter-inquiry',
    };
    const final = {
      ...proposal,
      id: '452a40d3-d899-5f0e-a9cd-a3695ffa395f',
      key: 'proposal.final',
    };
    document.entities.push(counter, final);
    signing.sourceRef = final.id;
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.final',
      sourceRef: final.id,
      targetRef: counter.id,
      label: '最终报价',
    });
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.counter-proposal',
      sourceRef: counter.id,
      targetRef: proposal.id,
      label: '回应上一轮',
    });
    const subjectLink = document.relationships.find(
      ({ id }) => id === 'rel-sourcing-targets-asset',
    )!;
    const subject = document.entities.find(
      ({ id }) => id === subjectLink.targetRef,
    )!;
    const scoped = selectScope(document, [proposal.contextRef!]);
    expect(scoped.relationships).toContainEqual(signing);
    expect(scoped.entities.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        first.id,
        proposal.id,
        counter.id,
        final.id,
        contract.id,
        subject.id,
      ]),
    );
    const channelIssues = () =>
      strictValidateDomainModel(scoped).issues.filter(({ code }) =>
        code.startsWith('entity.channel'),
      );
    expect(channelIssues()).toEqual([]);
    scoped.relationships = scoped.relationships.filter(
      ({ id }) => id !== subjectLink.id,
    );
    expect(channelIssues()).toContainEqual(
      expect.objectContaining({
        code: 'entity.channelEntry.subject',
        objectId: first.id,
      }),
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
  it('reports nothing for the golden fixture', async () => {
    const { document } = await load('valid-traceable-subscription');

    expect(strictValidateDomainModel(document).issues).toEqual([]);
    expect(completenessGaps(document)).toEqual([]);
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

    expect(completenessGaps(withoutRequests)).toEqual(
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

      expect(completenessGaps(document)).toEqual([]);
    },
  );
});
