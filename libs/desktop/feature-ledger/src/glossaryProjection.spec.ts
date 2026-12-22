import { beforeAll, describe, expect, it } from 'vitest';
import {
  createDomainGraph,
  createWorkspaceSearchRecords,
  parseModelSourceFiles,
  readSemanticTermKey,
  semanticQueryOf,
  semanticTermEntityIds,
  storyStepLocationSchema,
  resolveStoryTraces,
  type DomainGraph,
  indexGlossaryDiagnostics,
  indexGlossaryOccurrences,
  indexGlossaryRoutes,
  projectGlossary,
  semanticTermKey as termKey,
  traceGlossaryImpact,
  type GlossaryProjection,
  type SemanticTerm as TermRef,
} from '@evidence/model-core';
import { canonicalStepRef, type ReadStoryAST } from '@evidence/schema';
import Papa from 'papaparse';

import { serializeLedgerCsv } from './domainLedgerCsv';
import {
  countLedgerCategories,
  filterEntityLedger,
  projectObjectRows,
} from './entityLedgerProjection';
import { searchGlossary } from './glossaryProjection';

const files = import.meta.glob<string>(
  '../../../evidence-model-core/tests/fixtures/regression/commodity-rfp/.evidence/model/**/*.json',
  { eager: true, query: '?raw', import: 'default' },
);

let graph: DomainGraph;
let glossary: GlossaryProjection;

beforeAll(() => {
  expect(Object.keys(files).length).toBeGreaterThan(0);
  const parsed = parseModelSourceFiles(
    Object.entries(files).map(([path, content]) => ({
      path: path.split('/.evidence/model/')[1]!,
      content,
    })),
  );
  expect(parsed.issues).toEqual([]);
  graph = createDomainGraph(parsed.document);
  glossary = projectGlossary(graph);
});

const entity = (key: string) => {
  const match = graph.entities().find((candidate) => candidate.key === key);
  if (!match) throw new Error(`Missing procurement object: ${key}`);
  return match;
};

const field = (key: string, attribute: string) => ({
  kind: 'field' as const,
  entityId: entity(key).id,
  attribute,
});

const rule = (ruleId: string) => ({ kind: 'rule' as const, ruleId });

const object = (key: string) => ({
  kind: 'object' as const,
  entityId: entity(key).id,
});

const lookup = (ref: TermRef) => glossary.byKey.get(termKey(ref));

const order = 'contract.commodity-order';
const payment = 'confirmation.payment';
const quotation = 'proposal.quotation';
const invoice = 'evidence.electronic-invoice';

describe('procurement business glossary', () => {
  it('projects modeled categories and keeps contexts out of the object list and CSV', () => {
    const counts: Record<string, number> = {};
    for (const { entity } of glossary.objects) {
      counts[entity.category] = (counts[entity.category] ?? 0) + 1;
    }
    expect(counts).toEqual({
      evidence: 11,
      participant: 3,
      role: 9,
      context: 4,
    });
    expect(glossary.terms.filter(({ kind }) => kind === 'field')).toHaveLength(
      50,
    );
    expect(glossary.terms.filter(({ kind }) => kind === 'rule')).toHaveLength(
      11,
    );
    expect(
      glossary.objects
        .flatMap(({ relationships }) => relationships)
        .filter(({ direction }) => direction === 'outgoing'),
    ).toHaveLength(24);
    const company = lookup(object('party.purchaser'));
    expect(company).toMatchObject({
      roles: expect.arrayContaining([entity('role.buyer')]),
      relationships: expect.arrayContaining([
        expect.objectContaining({
          direction: 'outgoing',
          entity: entity('role.buyer'),
          relation: expect.objectContaining({ kind: 'plays_role' }),
        }),
      ]),
    });
    const rows = projectObjectRows(
      null,
      glossary.objects,
      indexGlossaryOccurrences(graph, []),
      indexGlossaryRoutes([]),
    );
    expect(countLedgerCategories(rows)).toEqual({
      all: 23,
      evidence: 11,
      bound_route: 0,
    });
    const evidence = filterEntityLedger(
      rows,
      'evidence',
      '',
      entity('context.commodity-order').id,
    );
    expect(evidence.length).toBeGreaterThan(1);
    expect(
      Papa.parse<string[]>(serializeLedgerCsv(evidence), {
        skipEmptyLines: true,
      })
        .data.slice(1)
        .map((row) => row[0]),
    ).toEqual(evidence.map(({ id }) => id));
    expect(searchGlossary(glossary, '发货单')[0]?.ref).toEqual(
      object('evidence.dispatch-note'),
    );
    expect(
      indexGlossaryOccurrences(
        graph,
        resolveStoryTraces(graph.document),
      ).byEntity.get(entity('evidence.dispatch-note').id),
    ).toBeUndefined();
  });

  it('ranks exact names and stable IDs over related terms without merging same-name fields', () => {
    expect(
      searchGlossary(glossary, ` ${entity(order).name.toUpperCase()} `)[0]?.ref,
    ).toEqual(object(order));
    expect(searchGlossary(glossary, order)[0]?.ref).toEqual(object(order));
    expect(searchGlossary(glossary, entity(order).id)[0]?.ref).toEqual(
      object(order),
    );
    expect(
      termKey({ kind: 'field', entityId: 'a#b', attribute: 'c' }),
    ).not.toBe(termKey({ kind: 'field', entityId: 'a', attribute: 'b#c' }));
    const term = field(order, 'quantity');
    expect(readSemanticTermKey(termKey(term))).toEqual(term);
    const renamed = { ...term, attribute: 'quantity_renamed' };
    expect(lookup(renamed)).toBeUndefined();
    expect(() => readSemanticTermKey('["field","quantity"]')).toThrow(
      'SEMANTIC_TERM_KEY',
    );
    const expired = searchGlossary(glossary, 'expired_at');
    const firstRelated = expired.findIndex(
      (term) => term.kind !== 'field' || term.attribute.name !== 'expired_at',
    );
    expect(firstRelated).toBeGreaterThan(1);
    expect(
      new Set(expired.slice(0, firstRelated).map(({ ref }) => termKey(ref)))
        .size,
    ).toBe(firstRelated);
    expect(
      searchGlossary(glossary, 'q.expired_at && order.unit_price_minor').map(
        ({ ref }) => ref,
      ),
    ).toContainEqual(rule('rule.quoted-price'));
    const routes = indexGlossaryRoutes([
      {
        id: 'order-operation',
        entityRef: entity(order).id,
        method: 'POST',
        path: '/order-contracts',
      },
    ]);
    expect(
      searchGlossary(glossary, 'post /ORDER-contracts', undefined, routes).map(
        ({ ref }) => ref,
      ),
    ).toContainEqual(object(order));
    expect(searchGlossary(glossary, '不存在的搜索')).toEqual([]);
  });

  it('resolves draft term identity, field provenance and procurement amounts without route analysis or acceptance', () => {
    const total = field(order, 'total_amount_minor');
    const { objects, byKey } = projectGlossary(graph);
    const identity = readSemanticTermKey(termKey(total));
    expect(semanticTermEntityIds(graph, [identity])).toEqual([total.entityId]);
    expect(byKey.get(termKey(identity))).toMatchObject({
      sourceEvidence: { kind: 'derived', direction: 'write' },
    });
    const missing = { ...total, attribute: 'total_amount_minor_old' };
    expect(semanticTermEntityIds(graph, [missing])).toBeUndefined();
    const original = graph.getEntity(total.entityId)!;
    const duplicate = createDomainGraph({
      ...graph.document,
      entities: [...graph.entities(), original],
    });
    expect(semanticTermEntityIds(duplicate, [total])).toBeUndefined();
    expect(projectGlossary(duplicate).byKey.has(termKey(total))).toBe(false);
    const traces = resolveStoryTraces(graph.document);
    const records = createWorkspaceSearchRecords(graph, traces);
    const index = records.stories;
    expect(records.projection.byKey.get(termKey(total))).toMatchObject({
      attribute: records.field(total.entityId, total.attribute),
      sourceEvidence: { kind: 'derived', direction: 'write' },
    });
    expect(
      index.byTerm
        .get(termKey(total))
        ?.filter(
          ({ flowId }) =>
            flowId === 'direct-order' || flowId === 'order-from-quotation',
        )
        .map(({ flowId, stepKey, sample }) => [flowId, stepKey, sample]),
    ).toEqual([
      ['direct-order', 'direct-order#sign', { source: 'preview', value: 4500 }],
      [
        'order-from-quotation',
        'order-from-quotation#sign',
        { source: 'preview', value: 15000 },
      ],
    ]);
    expect(
      projectObjectRows(null, objects, index).find(
        ({ id }) => id === total.entityId,
      ),
    ).toMatchObject({ gate: 'unchecked' });
  });

  it('traces order quantity and price to payment without making a completion condition write delivery quantity', () => {
    const quantity = field(order, 'quantity');
    const unitPrice = field(order, 'unit_price_minor');
    const total = field(order, 'total_amount_minor');
    const paid = field(payment, 'paid_minor');
    const completion = rule('rule.delivery-completed');
    const downstream = traceGlossaryImpact(glossary, quantity, 'downstream');
    expect(traceGlossaryImpact(glossary, quantity, 'downstream', 1)).toEqual(
      downstream.filter(({ depth }) => depth === 1),
    );
    expect(downstream).toEqual(
      expect.arrayContaining([
        {
          from: quantity,
          to: total,
          via: rule('rule.order-total'),
          kind: 'derivation',
          depth: 1,
          visited: false,
        },
        {
          from: quantity,
          to: completion,
          via: completion,
          kind: 'rule-read',
          depth: 1,
          visited: false,
        },
        {
          from: total,
          to: paid,
          via: rule('rule.payment-total'),
          kind: 'derivation',
          depth: 2,
          visited: false,
        },
      ]),
    );
    expect(downstream.map(({ to }) => to)).not.toContainEqual(
      field('confirmation.delivery', 'delivered_quantity'),
    );
    expect(
      traceGlossaryImpact(glossary, paid, 'upstream').map(({ from }) => from),
    ).toEqual([total, quantity, unitPrice]);
    expect(traceGlossaryImpact(glossary, completion, 'downstream')).toEqual([]);
  });

  it('distinguishes quote member reads, capability output, drafts and unrecorded direct sources', () => {
    expect(lookup(rule('rule.quoted-price'))).toMatchObject({
      reads: expect.arrayContaining([
        field(quotation, 'started_at'),
        field(quotation, 'expired_at'),
        field(quotation, 'unit_price_minor'),
        field(order, 'signed_at'),
        field(order, 'unit_price_minor'),
      ]),
      unknownReads: [],
      writes: [],
    });
    expect(lookup(field(invoice, 'invoice_number'))).toMatchObject({
      fieldSource: 'capability_output',
      capability: {
        role: { key: 'role.tax-invoicing' },
        operation: { name: 'issue_electronic_invoice' },
        output: { name: 'invoice_number' },
      },
    });
    expect(lookup(field(order, 'quantity'))).toMatchObject({
      fieldSource: 'undeclared',
    });
    expect(lookup(field(order, 'total_amount_minor'))).toMatchObject({
      fieldSource: 'derived',
    });

    const model = structuredClone(graph.document);
    const draft = model.rules.find(({ id }) => id === 'rule.quoted-price')!;
    draft.expression =
      'order.unit_price_minor == quotes.unit_price_minor && order[missing] > 0';
    const projected = projectGlossary(createDomainGraph(model));
    expect(projected.byKey.get(termKey(rule(draft.id)))).toMatchObject({
      reads: [field(order, 'unit_price_minor')],
      unknownReads: expect.arrayContaining([
        { alias: 'quotes', entityId: entity(quotation).id },
        { alias: 'order', entityId: entity(order).id },
        { alias: 'missing' },
      ]),
      writes: [],
    });
  });

  it('traces declared references and facts while retaining isolated or incomplete objects', () => {
    const model = structuredClone(graph.document);
    const orderQuantity = field(order, 'quantity');
    const dispatchQuantity = field(
      'evidence.dispatch-note',
      'delivered_quantity',
    );
    const deliveredQuantity = field(
      'confirmation.delivery',
      'delivered_quantity',
    );
    const fields = new Map(model.entities.map((entity) => [entity.id, entity]));
    fields
      .get(orderQuantity.entityId)!
      .attributes!.find(
        ({ name }) => name === orderQuantity.attribute,
      )!.source = { kind: 'fact' };
    const reference = fields
      .get(dispatchQuantity.entityId)!
      .attributes!.find(({ name }) => name === dispatchQuantity.attribute)!;
    reference.source = {
      kind: 'reference',
      entityRef: orderQuantity.entityId,
      attribute: orderQuantity.attribute,
    };
    const downstream = fields
      .get(deliveredQuantity.entityId)!
      .attributes!.find(({ name }) => name === deliveredQuantity.attribute)!;
    downstream.source = {
      kind: 'reference',
      entityRef: dispatchQuantity.entityId,
      attribute: dispatchQuantity.attribute,
    };
    const contexts = model.entities.filter(
      ({ category }) => category === 'context',
    );
    for (const item of contexts.slice(0, 2)) item.label = '同名边界';
    const closedEdge = model.relationships.find(
      ({ kind }) => kind === 'plays_role',
    )!;
    const deleted = closedEdge.targetRef;
    model.entities = model.entities.filter(({ id }) => id !== deleted);
    let projected = projectGlossary(createDomainGraph(model));
    expect(projected.byKey.get(termKey(orderQuantity))).toMatchObject({
      fieldSource: 'fact',
    });
    expect(projected.byKey.get(termKey(dispatchQuantity))).toMatchObject({
      fieldSource: 'reference',
      sourceEntity: { id: orderQuantity.entityId },
    });
    expect(
      traceGlossaryImpact(projected, deliveredQuantity, 'upstream'),
    ).toEqual([
      {
        from: dispatchQuantity,
        to: deliveredQuantity,
        via: dispatchQuantity,
        kind: 'reference',
        depth: 1,
        visited: false,
      },
      {
        from: orderQuantity,
        to: dispatchQuantity,
        via: orderQuantity,
        kind: 'reference',
        depth: 2,
        visited: false,
      },
    ]);
    expect(
      searchGlossary(projected, '同名边界')
        .slice(0, 2)
        .map(({ ref }) => ref),
    ).toEqual(
      contexts.slice(0, 2).map(({ id }) => ({ kind: 'object', entityId: id })),
    );
    expect(
      projected.byKey.get(
        termKey({ kind: 'object', entityId: closedEdge.sourceRef }),
      ),
    ).toMatchObject({
      relationships: expect.arrayContaining([
        expect.objectContaining({ relation: closedEdge, entity: undefined }),
      ]),
    });
    reference.source = {
      kind: 'reference',
      entityRef: orderQuantity.entityId,
      attribute: 'removed_field',
    };
    projected = projectGlossary(createDomainGraph(model));
    expect(projected.byKey.get(termKey(dispatchQuantity))).toMatchObject({
      fieldSource: 'unresolved',
      sourceIssue: expect.stringContaining('removed_field'),
    });
    expect(projected.byKey.get(termKey(deliveredQuantity))).toMatchObject({
      fieldSource: 'unresolved',
    });
    expect(
      traceGlossaryImpact(projected, deliveredQuantity, 'upstream'),
    ).toEqual([]);
  });

  it.each(['attribute', 'entity'] as const)(
    'leaves delivered quantity unresolved when the provider %s is duplicated',
    (duplicate) => {
      const model = structuredClone(graph.document);
      const quantity = field(order, 'quantity');
      const delivered = field('confirmation.delivery', 'delivered_quantity');
      const provider = model.entities.find(
        ({ id }) => id === quantity.entityId,
      )!;
      const receiver = model.entities.find(
        ({ id }) => id === delivered.entityId,
      )!;
      const declaration = {
        kind: 'reference',
        entityRef: quantity.entityId,
        attribute: quantity.attribute,
      } as const;
      const attribute = receiver.attributes!.find(
        ({ name }) => name === delivered.attribute,
      )!;
      attribute.source = declaration;
      attribute.keyData = true;
      const verified = projectGlossary(createDomainGraph(model));
      expect(traceGlossaryImpact(verified, delivered, 'upstream')).toEqual([
        expect.objectContaining({ from: quantity, kind: 'reference' }),
      ]);

      if (duplicate === 'entity') {
        model.entities.push(structuredClone(provider));
      } else {
        provider.attributes!.push({
          ...provider.attributes!.find(
            ({ name }) => name === quantity.attribute,
          )!,
          label: '重复数量',
        });
      }
      const draft = createDomainGraph(model);
      const projected = projectGlossary(draft);
      expect(projected.byKey.get(termKey(delivered))).toMatchObject({
        fieldSource: 'unresolved',
        sourceEvidence: { kind: 'unresolved', declaration },
        keyData: { decisionOwed: true, providers: [] },
      });
      expect(semanticQueryOf(draft)(delivered).data).toMatchObject({
        status: 'found',
        fieldSource: { kind: 'unresolved', declaration },
      });
      expect(traceGlossaryImpact(projected, delivered, 'upstream')).toEqual([]);
      expect(traceGlossaryImpact(projected, quantity, 'downstream')).toEqual(
        [],
      );
    },
  );

  it.each(['operation', 'output'] as const)(
    'does not verify a capability provider with a repeated %s',
    (duplicate) => {
      const model = structuredClone(graph.document);
      const number = field(invoice, 'invoice_number');
      const issuer = model.entities.find(
        ({ key }) => key === 'role.tax-invoicing',
      );
      if (issuer?.category !== 'role')
        throw Error('Missing tax invoicing role');
      const operation = issuer.capabilities!.find(
        ({ name }) => name === 'issue_electronic_invoice',
      )!;
      if (duplicate === 'operation') {
        issuer.capabilities!.push(structuredClone(operation));
      } else {
        operation.outputs.push({
          ...operation.outputs.find(({ name }) => name === 'invoice_number')!,
        });
      }
      const projected = projectGlossary(createDomainGraph(model));
      expect(projected.byKey.get(termKey(number))).toMatchObject({
        fieldSource: 'unresolved',
        capability: undefined,
      });
      expect(traceGlossaryImpact(projected, number, 'upstream')).toEqual([]);
    },
  );

  it('terminates cyclic derivations and never fabricates a write when declarations differ', () => {
    const total = field(order, 'total_amount_minor');
    const paid = field(payment, 'paid_minor');
    const model = structuredClone(graph.document);
    const derivation = model.rules.find(({ id }) => id === 'rule.order-total')!;
    derivation.bindings.result = { ref: paid.entityId };
    derivation.expression = 'result.paid_minor';
    let projected = projectGlossary(createDomainGraph(model));
    expect(traceGlossaryImpact(projected, total, 'downstream')).toEqual([
      {
        from: total,
        to: paid,
        via: rule('rule.payment-total'),
        kind: 'derivation',
        depth: 1,
        visited: false,
      },
      {
        from: paid,
        to: total,
        via: rule('rule.order-total'),
        kind: 'derivation',
        depth: 2,
        visited: true,
      },
    ]);
    model.entities
      .find(({ id }) => id === paid.entityId)!
      .attributes!.find(
        ({ name }) => name === paid.attribute,
      )!.derivedByRuleRef = 'rule.missing';
    projected = projectGlossary(createDomainGraph(model));
    expect(projected.byKey.get(termKey(paid))).toMatchObject({
      fieldSource: 'unresolved',
    });
    expect(
      traceGlossaryImpact(projected, total, 'downstream').map(({ to }) => to),
    ).toEqual([rule('rule.payment-total')]);
  });

  it('keeps authored occurrences, read-only lookups, replay entrances and evidence values separate', () => {
    const flows = resolveStoryTraces(graph.document);
    const direct = flows.find(({ flowId }) => flowId === 'direct-order')!;
    const sign = direct.steps.find(({ stepId }) => stepId === 'sign')!;
    const bill = direct.steps.find(({ stepId }) => stepId === 'bill')!;
    const sku = entity('thing.sku');
    const fixture = {
      storyId: direct.flowId,
      fixtureId: 'sku-fixture',
      ref: 'direct-order#sku-fixture',
      origin: 'local' as const,
      entityId: sku.id,
      entityLabel: sku.label,
      dependsOn: [],
      values: {},
    };
    const withFixture = {
      ...direct,
      steps: [{ ...sign, basedOn: [fixture.ref] }],
      fixtures: [fixture],
    };
    expect(
      indexGlossaryOccurrences(graph, [withFixture]).byEntity.get(sku.id),
    ).toMatchObject([
      {
        flowId: direct.flowId,
        stepKey: sign.ref,
        entityId: sign.entityId,
        reason: 'basedOn',
      },
    ]);
    const readStory: ReadStoryAST = {
      type: 'read_story',
      id: 'inspect-order',
      title: '查阅订单',
      origin: 'authored',
      primaryContextRef: entity('context.commodity-order').id,
      steps: [
        {
          id: 'lookup',
          sequence: 1,
          actorRef: sign.actorRef,
          readKind: 'canonical_detail',
          targetEntityRef: sign.entityId,
        },
      ],
    };
    const replay = {
      ...direct,
      journey: true as const,
      flowId: 'test-replay',
      steps: [
        {
          ...sign,
          ref: 'replay-one#sign',
          instanceLabel: '第一份',
          origin: 'prerequisite' as const,
        },
        {
          ...sign,
          ref: 'replay-two#sign',
          instanceLabel: '第二份',
          origin: 'prerequisite' as const,
        },
      ],
    };
    const index = indexGlossaryOccurrences(
      graph,
      [...flows, replay],
      [readStory],
    );
    const quantity = termKey(field(order, 'quantity'));
    expect(index.definitionCounts.get(quantity)).toBe(2);
    const replayLocations = index.byTerm
      .get(quantity)!
      .filter(({ flowId }) => flowId === replay.flowId);
    expect(
      replayLocations.map(
        ({
          snapshot,
          flowId,
          stepKey,
          storyId,
          authorStepRef,
          journeyId,
          sourceKind,
        }) =>
          storyStepLocationSchema.parse(
            JSON.parse(
              JSON.stringify({
                snapshot,
                flowId,
                stepKey,
                storyId,
                authorStepRef,
                journeyId,
                sourceKind,
              }),
            ),
          ),
      ),
    ).toEqual(
      ['replay-one#sign', 'replay-two#sign'].map((stepKey) => ({
        snapshot: expect.objectContaining({
          modelId: graph.document.manifest.id,
        }),
        flowId: replay.flowId,
        journeyId: replay.flowId,
        stepKey,
        storyId: direct.flowId,
        authorStepRef: sign.ref,
        sourceKind: 'prerequisite',
      })),
    );
    expect(
      storyStepLocationSchema.safeParse({
        flowId: replay.flowId,
        stepKey: sign.ref,
      }).success,
    ).toBe(false);
    expect(
      index.byTerm
        .get(quantity)
        ?.filter(({ flowId }) => flowId !== replay.flowId)
        .map(({ sample }) => sample),
    ).toEqual([
      { value: 3, source: 'authored' },
      { value: 12, source: 'authored' },
    ]);
    expect(
      index.byTerm
        .get(quantity)
        ?.filter(({ flowId }) => flowId === replay.flowId)
        .map(({ stepKey, instanceLabel }) => [stepKey, instanceLabel]),
    ).toEqual([
      ['replay-one#sign', '第一份'],
      ['replay-two#sign', '第二份'],
    ]);
    expect(index.byEntity.get(sign.entityId)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          stepKey: bill.ref,
          entityId: bill.entityId,
          reason: 'basedOn',
        }),
        expect.objectContaining({
          flowId: readStory.id,
          stepKey: canonicalStepRef(readStory.id, 'lookup'),
          read: true,
        }),
      ]),
    );
    expect(
      index.byEntity
        .get(sign.targetActorRef!)
        ?.find(({ stepKey }) => stepKey === sign.ref),
    ).toMatchObject({ entityId: sign.entityId, reason: 'actor' });
    expect(index.byTerm.get(quantity)?.some(({ read }) => read)).toBe(false);
    const rows = projectObjectRows(null, glossary.objects, index);
    expect(
      filterEntityLedger(rows, 'all', entity('role.supplier').label).map(
        ({ id }) => id,
      ),
    ).toContain(sign.entityId);
    expect(
      filterEntityLedger(rows, 'all', '第二份').map(({ id }) => id),
    ).toContain(sign.entityId);
  });

  it('distinguishes pending analysis and checked objects with zero findings or routes', () => {
    const id = entity(order).id;
    const noStories = indexGlossaryOccurrences(graph, []);
    expect(indexGlossaryRoutes(undefined)).toBeUndefined();
    expect(indexGlossaryRoutes([])?.get(id)).toBeUndefined();
    expect(
      projectObjectRows(null, glossary.objects, noStories).find(
        (row) => row.id === id,
      ),
    ).toMatchObject({ routes: undefined, gate: 'unchecked' });
    expect(
      projectObjectRows(
        new Map(),
        glossary.objects,
        noStories,
        indexGlossaryRoutes([]),
      ).find((row) => row.id === id),
    ).toMatchObject({ routes: [], gate: 'clear' });
    for (const severity of ['info', 'warn', 'block'] as const) {
      expect(
        indexGlossaryDiagnostics(new Map([[id, { severity, issues: [] }]]), id),
      ).toBe(severity);
    }
  });
});
