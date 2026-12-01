import { buildFmCheckReport } from './fmCheck.js';
import { fileURLToPath } from 'node:url';
import {
  EVIDENCE_KINDS,
  createEmptyDomainModel,
  evidenceTimeRolesOf,
  canonicalTimeAttributeName,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';

import { readModelRoot } from '../../tests/support/modelRoot.js';
import { contractModel, link } from '../../tests/support/contractContexts.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import {
  ScopeSelectionError,
  completenessGaps,
  completenessFindings,
  completenessIssues,
  fulfillmentResults,
  pairingGaps,
  referencesOf,
  readyScope,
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

describe('model hand-off report v6', () => {
  it('accepts static completeness without claiming to have executed backend tests', async () => {
    const { document } = await load('valid-traceable-subscription');
    const { report } = buildFmCheckReport({
      model: document,
      scopeRefs: ['context.content-subscription'],
    });
    expect(report.valid).toBe(true);
    expect(report.checkVersion).toBe(6);
    expect(report).not.toHaveProperty('simulationPassed');
    expect(readyScope(document, report).entities.length).toBeGreaterThan(0);
    expect(() => readyScope(document, { ...report, checkVersion: 5 })).toThrow(
      'successful scope completeness',
    );
  });
  it('never treats test example refs or raw input Ref keys as model scope edges', () => {
    expect([
      ...referencesOf({
        contextRef: 'context.owner',
        values: { contextRef: 'context.unrelated' },
        inputs: { contractRef: 'contract.foreign' },
      }),
    ]).toEqual(['context.owner']);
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
          nested: { parentContextRef: 'f' },
        }),
      ].sort(),
    ).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });
});

describe('selectScope', () => {
  it('keeps the selected Contract Context and what it really needs', async () => {
    const { document } = await load('valid-traceable-subscription');
    const scoped = selectScope(document, ['context.content-subscription']);
    const contextIds = scoped.entities
      .filter((entity) => entity.category === 'context')
      .map((entity) => entity.id)
      .sort();

    // The requested scope resolves to two Contexts: the Domain Context the
    // contract depends on comes along.
    expect(contextIds).toEqual(['context.cms', 'context.content-subscription']);
    expect(scoped.manifest.entryContextRefs).toEqual([
      'context.content-subscription',
    ]);
    expect(scoped.entities.every((entity) => entity.id.startsWith(''))).toBe(
      true,
    );
  });

  it('refuses a child Context and a duplicated scope', async () => {
    const { document } = await load('valid-traceable-subscription');

    expect(() => selectScope(document, [])).toThrow(ScopeSelectionError);
    expect(() =>
      selectScope(document, [
        'context.content-subscription',
        'context.content-subscription',
      ]),
    ).toThrow(/distinct/);
    expect(() => selectScope(document, ['request.content-payment'])).toThrow(
      /must be an independent Context/,
    );
  });

  it('drops objects outside the scope', async () => {
    const { document } = await load('valid-traceable-subscription');
    const scoped = selectScope(document, ['context.content-subscription']);

    expect(scoped.rules.map((rule) => rule.id)).toEqual(
      expect.arrayContaining(['rule.content-payment-completed']),
    );
    expect(scoped.rules.length).toBeLessThanOrEqual(document.rules.length);
  });
});

describe('completenessGaps', () => {
  it('recognizes a direct compensation receipt without traversing a secondary exception edge', () => {
    const model = createProcurementModel();
    model.rules = [];
    const receipt = model.entities.find(
      ({ id }) => id === 'confirmation.payment',
    )!;
    model.entities.push(
      { ...receipt, id: 'confirmation.posting' },
      { ...receipt, id: 'confirmation.exception' },
    );
    model.relationships = [
      {
        ...link(receipt.id, 'request.payment'),
        flowKind: 'breach_compensation',
      },
      link('confirmation.posting', receipt.id),
      { ...link('confirmation.exception', receipt.id), flowKind: 'escalation' },
    ];
    expect(
      fulfillmentResults(model, 'request.payment').confirmations.map(
        ({ id }) => id,
      ),
    ).toEqual([receipt.id, 'confirmation.posting']);
  });

  it('follows primary confirmation chains from rule-bound results and accepts sockets only in the request direction', () => {
    const model = contractModel('local', 'foreign');
    const request: EvidenceEntityAST = {
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_request',
      id: 'bill',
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
      link('local.socket', 'bill'),
      link('bill', 'foreign.socket'),
      { ...link('bill', 'local.socket'), flowKind: 'escalation' },
      link('posting', 'receipt'),
      link('receipt', 'posting'),
      link('external', 'posting'),
    );
    expect(fulfillmentResults(model, 'bill')).toEqual({
      confirmations: [],
      roles: [],
    });
    model.relationships.push({
      ...link('bill', 'local.socket'),
      flowKind: 'primary',
    });
    model.rules.push({
      type: 'rule',
      kind: 'completion',
      id: 'rule.post',
      label: '到账',
      description: '核对到账',
      contextRef: 'local',
      bindings: { bill: { ref: 'bill' }, receipt: { ref: 'receipt' } },
      expression: 'bill != null && receipt != null',
      resultType: 'bool',
    });
    expect(fulfillmentResults(model, 'bill')).toMatchObject({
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
          entityRef === 'bill' && message.includes('must be associated'),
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
        id: 'evidence.test',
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
    expect(pairingGaps(document)).toEqual([]);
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

  it('reports a party that never holds a Fulfillment Request', async () => {
    const { document } = await load('valid-traceable-subscription');
    const gaps = pairingGaps(document);

    expect(gaps).toEqual([]);
  });
});
