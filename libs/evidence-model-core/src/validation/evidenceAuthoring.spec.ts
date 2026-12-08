import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';
import {
  buildFmCheckReport,
  buildKeyDataLedger,
  parseModelSourceFiles,
  serializeDomainModel,
} from '../index.js';

const evidence = (
  kind: EvidenceEntityAST['kind'],
  name: string,
  label: string,
): EvidenceEntityAST => ({
  type: 'entity',
  category: 'evidence',
  id: globalThis.crypto.randomUUID(),
  key: `evidence.${kind.replaceAll('_', '-')}`,
  kind,
  name,
  label,
});

const receipt = evidence(
  'fulfillment_confirmation',
  'Payment Confirmation',
  '付款确认',
);

const reload = (document: ReturnType<typeof createEmptyDomainModel>) =>
  parseModelSourceFiles(serializeDomainModel(document), { validate: true });

describe('evidence-first authoring', () => {
  it('saves an unresolved provider but keeps the key data item pending', () => {
    const model = createEmptyDomainModel();
    model.entities.push({
      ...receipt,
      attributes: [
        {
          name: 'amount',
          label: '金额',
          meaning: '实付金额',
          keyData: true,
          source: {
            kind: 'contract-term',
            entityRef: '466e6e8f-0007-5214-a897-687916a996d8',
            attribute: 'price',
          },
        },
      ],
    });
    expect(reload(model).issues).toEqual([]);
    expect(buildKeyDataLedger(model).decisionOwed[0]).toMatchObject({
      attribute: 'amount',
      providers: [],
    });
    expect(buildFmCheckReport({ model }).report).toMatchObject({
      consistent: true,
      advisories: [
        expect.objectContaining({
          code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
          entityId: receipt.id,
        }),
      ],
    });
  });

  it('reports malformed source declarations as errors rather than tracing them', () => {
    const model = createEmptyDomainModel();
    model.entities.push({
      ...receipt,
      attributes: [
        {
          name: 'amount',
          label: '金额',
          meaning: '实付金额',
          keyData: true,
          source: null as never,
        },
      ],
    });
    const { report } = buildFmCheckReport({ model });
    expect(report.consistent).toBe(false);
    expect(report.errors.join('\n')).toContain('attributes[0].source');
  });

  it('reports missing responsibility and time as scope gaps, not graph errors', () => {
    const model = createEmptyDomainModel();
    const id = '05310dfc-5ec1-5b30-a90f-da60ce735658';
    model.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id,
        key: 'context.sales',
        name: 'Sales',
        label: '销售',
      },
      { ...receipt, contextRef: id },
    );
    const { report } = buildFmCheckReport({ model, scopeRefs: [id] });
    expect(report).toMatchObject({
      consistent: true,
      complete: false,
      errors: [],
    });
    expect(report.gaps.join('\n')).toMatch(/responsibleRoleRef/);
    expect(report.gaps.join('\n')).toMatch(/occurrence/);
  });
});
