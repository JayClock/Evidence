import {
  createEmptyDomainModel,
  type EvidenceEntityAST,
} from '@evidence/schema';
import { buildKeyDataLedger } from '../keyData/keyDataLedger.js';
import {
  analyzeTraceability,
  extractRuleAttributeAccesses,
  resolveRuleFieldReads,
} from './traceability.js';

const extract = (expression: string) =>
  extractRuleAttributeAccesses({
    id: 'rule.trace',
    bindings: {
      request: { ref: '186b3e07-8be8-5cea-ad93-f899c416d066' },
      confirmations: {
        ref: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        cardinality: 'many',
      },
      proofs: {
        ref: '45a622c1-3197-5480-a625-065b11b5859a',
        cardinality: 'many',
      },
      key: { type: 'string' },
    },
    expression,
  });

const access = (entityRef: string, attribute: string, binding: string) => ({
  entityRef,
  attribute,
  binding,
});

it.each([false, true])(
  'uses the last declaration when a duplicate entity has its attribute: %s',
  (lastHasAttribute) => {
    const model = createEmptyDomainModel();
    const entity: EvidenceEntityAST = {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      contextRef: '6b07ebba-75ee-4b13-9263-23bba8f09338',
      id: '186b3e07-8be8-5cea-ad93-f899c416d066',
      key: 'receipt',
      name: 'Receipt',
      label: '回执',
    };
    const amount = {
      name: 'amount',
      label: '金额',
      meaning: '单位为分',
      valueType: 'int',
      required: true,
    } as const;
    const withAmount = { ...entity, attributes: [amount, amount] };
    model.entities = lastHasAttribute
      ? [entity, withAmount]
      : [withAmount, entity];
    model.rules = [
      {
        type: 'rule',
        id: 'rule.amount',
        kind: 'invariant',
        label: '检查金额',
        description: '金额为正',
        contextRef: '6b07ebba-75ee-4b13-9263-23bba8f09338',
        bindings: { receipt: { ref: entity.id } },
        trigger: { event: 'on_emit', subjectRef: entity.id },
        expression: 'receipt.amount > 0',
        resultType: 'bool',
      },
    ];
    expect(analyzeTraceability(model).errors).toEqual([
      `${entity.id}: duplicate attribute name 'amount'`,
      ...(lastHasAttribute
        ? []
        : [
            `rule.amount: CEL binding 'receipt' reads unknown attribute '${entity.id}#amount'`,
          ]),
    ]);
  },
);

it.each([false, true])(
  'traces a 12,000-field source chain with reversed IDs: %s',
  (reverseIds) => {
    const model = createEmptyDomainModel();
    const length = 12_000;
    const ref = (index: number) =>
      `00000000-0000-4000-8000-${String(reverseIds ? length - index : index).padStart(12, '0')}`;
    model.entities = Array.from({ length }, (_, index) => ({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      contextRef: '6b07ebba-75ee-4b13-9263-23bba8f09338',
      id: ref(index),
      key: `evidence.${index}`,
      name: `Receipt ${index}`,
      label: `回执 ${index}`,
      attributes: [
        {
          name: 'amount',
          label: '金额',
          meaning: '单位为分',
          valueType: 'int',
          required: false,
          keyData: true,
          ...(index + 1 < length && {
            source: {
              kind: 'reference',
              entityRef: ref(index + 1),
              attribute: 'amount',
            },
          }),
        },
      ],
    }));
    const ledger = buildKeyDataLedger(model);
    expect(ledger.entries).toHaveLength(length);
    expect(ledger.counts['preceding-evidence']).toBe(length - 1);
    const { document, errors, advisories } = analyzeTraceability(model);
    expect(errors).toEqual([]);
    expect(advisories).toEqual([]);
    expect(document.edges).toHaveLength(length - 1);
    expect(
      document.edges.find(({ target }) => target === `${ref(0)}#amount`),
    ).toEqual({
      source: `${ref(1)}#amount`,
      target: `${ref(0)}#amount`,
      sourceKind: 'reference',
    });
  },
);

describe('native CEL attribute lineage', () => {
  it('keeps proven reads through local aliases alongside dynamic and unknown accesses', () => {
    const attribute = {
      name: 'amount',
      label: '金额',
      meaning: '金额',
      valueType: 'int',
      required: true,
    } as const;
    const reads = resolveRuleFieldReads(
      {
        attribute: (_ref, name) => (name === 'amount' ? attribute : undefined),
      },
      {
        id: 'rule.field-reads',
        expression:
          'cel.bind(r, request, quotes.all(request, request.amount > r.amount) && r[key] > 0 && quotes.all(q, q.unmodeled > absent))',
        bindings: {
          request: { ref: 'request-id' },
          quotes: { ref: 'quote-id', cardinality: 'many' },
          key: { type: 'string' },
        },
      },
    );
    expect(reads.unknownReads).toHaveLength(3);
    expect(reads).toEqual({
      status: 'analyzed',
      reads: [
        access('quote-id', 'amount', 'quotes'),
        access('request-id', 'amount', 'request'),
      ],
      unknownReads: expect.arrayContaining([
        { alias: 'request', entityId: 'request-id' },
        { alias: 'quotes', entityId: 'quote-id' },
        { alias: 'absent' },
      ]),
    });
  });

  it('leaves invalid collection access and unparsed rules as object associations', () => {
    const attribute = {
      name: 'amount',
      label: '金额',
      meaning: '金额',
      valueType: 'int',
      required: true,
    } as const;
    const graph = { attribute: () => attribute };
    const bindings = {
      quotes: { ref: 'quote-id', cardinality: 'many' as const },
    };
    for (const expression of [
      'quotes.amount',
      'quotes[0].amount',
      'quotes.all(',
    ]) {
      expect(
        resolveRuleFieldReads(graph, {
          id: 'rule.field-reads',
          expression,
          bindings,
        }),
      ).toEqual({
        status: expression === 'quotes.all(' ? 'not-analyzed' : 'analyzed',
        reads: [],
        unknownReads: [{ alias: 'quotes', entityId: 'quote-id' }],
      });
    }
  });
  it('traces nested and chained macros, including filtered maps', () => {
    const result = extract(`confirmations.filter(c, c.amount > 0).map(c,
      proofs.exists(p, p.number == c.number), c).all(c, c.amount == request.amount)`);
    expect(result.errors).toEqual([]);
    expect(new Set(result.accesses)).toEqual(
      new Set([
        access(
          '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          'amount',
          'confirmations',
        ),
        access(
          '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          'number',
          'confirmations',
        ),
        access('45a622c1-3197-5480-a625-065b11b5859a', 'number', 'proofs'),
        access('186b3e07-8be8-5cea-ad93-f899c416d066', 'amount', 'request'),
      ]),
    );
  });

  it('retains each macro scope when local names shadow business aliases', () => {
    const result = extract(`confirmations.exists(request,
      proofs.exists(request, request.proof_number != "") && request.number != "")
      && request.amount > 0`);
    expect(result.errors).toEqual([]);
    expect(new Set(result.accesses)).toEqual(
      new Set([
        access(
          '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          'number',
          'confirmations',
        ),
        access(
          '45a622c1-3197-5480-a625-065b11b5859a',
          'proof_number',
          'proofs',
        ),
        access('186b3e07-8be8-5cea-ad93-f899c416d066', 'amount', 'request'),
      ]),
    );
  });

  it('does not mistake unknown collection locals or transformed values for entities', () => {
    expect(extract('[1].exists(request, request.field == 1)').accesses).toEqual(
      [],
    );
    const result = extract(
      'confirmations.map(c, c.amount).all(request, request.imaginary > 0)',
    );
    expect(result.errors).toEqual([]);
    expect(new Set(result.accesses)).toEqual(
      new Set([
        access(
          '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          'amount',
          'confirmations',
        ),
      ]),
    );
  });

  it('traces static indexes, nested maps, lists, unary and conditional nodes', () => {
    const result = extract(
      '!false ? [{"value": -request["amount"]}][0].value > request.amount : has(request.number)',
    );
    expect(result.errors).toEqual([]);
    expect(new Set(result.accesses)).toEqual(
      new Set([
        access('186b3e07-8be8-5cea-ad93-f899c416d066', 'amount', 'request'),
        access('186b3e07-8be8-5cea-ad93-f899c416d066', 'number', 'request'),
      ]),
    );
  });

  it('keeps collection and dynamic-index modeling checks', () => {
    expect(extract('confirmations.amount > 0').errors).toEqual([
      "rule.trace: many binding 'confirmations' must be accessed through a CEL collection macro",
    ]);
    expect(extract('request.all(r, r.amount > 0)').errors).toEqual([
      "rule.trace: CEL macro 'all' iterates binding 'request', which must declare cardinality: many",
    ]);
    expect(extract('request[key] > 0').errors).toEqual([
      "rule.trace: Entity binding 'request' must use a static string attribute index for traceability",
    ]);
    expect(extract('confirmations[0].amount > 0').errors).toEqual([
      "rule.trace: many binding 'confirmations' must be accessed through a CEL collection macro",
    ]);
  });

  it('does not require many cardinality for a modeled list attribute', () => {
    const result = extract('request.items.all(item, item > 0)');
    expect(result.errors).toEqual([]);
    expect(new Set(result.accesses)).toEqual(
      new Set([
        access('186b3e07-8be8-5cea-ad93-f899c416d066', 'items', 'request'),
      ]),
    );
  });

  it('traces cel.bind aliases without treating the binder as a business input', () => {
    const result = extract('cel.bind(r, request, r.amount > 0)');
    expect(result.errors).toEqual([]);
    expect(new Set(result.accesses)).toEqual(
      new Set([
        access('186b3e07-8be8-5cea-ad93-f899c416d066', 'amount', 'request'),
      ]),
    );
  });

  it('leaves native parse failures to syntax diagnostics', () => {
    expect(extract('request.')).toEqual({ accesses: [], errors: [] });
    expect(extract('confirmations.exists(1, true)')).toEqual({
      accesses: [],
      errors: [],
    });
  });
});
