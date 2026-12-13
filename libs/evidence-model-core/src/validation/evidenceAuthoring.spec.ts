import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  isFulfillmentConfirmation,
} from '@evidence/schema';
import {
  buildFmCheckReport,
  buildKeyDataLedger,
  parseModelSourceFiles,
  serializeDomainModel,
} from '../index.js';

import { createProcurementModel } from '../testing/modelFixture.js';

const reload = (document: ReturnType<typeof createEmptyDomainModel>) =>
  parseModelSourceFiles(serializeDomainModel(document), { validate: true });

describe('evidence-first authoring', () => {
  it('saves an unresolved provider but keeps the key data item pending', () => {
    const model = createProcurementModel();
    const receipt = model.entities.find(isFulfillmentConfirmation)!;
    receipt.attributes!.push({
      name: 'amount',
      label: '模拟到账金额',
      meaning: '待确认来源的实付金额',
      valueType: 'money',
      required: false,
      keyData: true,
      source: {
        kind: 'reference',
        entityRef: '466e6e8f-0007-5214-a897-687916a996d8',
        attribute: 'price',
      },
    });
    expect(reload(model).issues).toEqual([]);
    expect(
      buildKeyDataLedger(model).decisionOwed.find(
        ({ attribute }) => attribute === 'amount',
      ),
    ).toMatchObject({
      attribute: 'amount',
      providers: [],
    });
    expect(buildFmCheckReport({ model }).report).toMatchObject({
      consistent: true,
      advisories: expect.arrayContaining([
        expect.objectContaining({
          code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
          entityId: receipt.id,
        }),
      ]),
    });
  });

  it('reports malformed source declarations as errors rather than tracing them', () => {
    const model = createProcurementModel();
    const receipt = model.entities.find(isFulfillmentConfirmation)!;
    receipt.attributes![0]!.source = null as never;
    const { report } = buildFmCheckReport({ model });
    expect(report.consistent).toBe(false);
    expect(report.errors.join('\n')).toContain('attributes[0].source');
  });

  it('reports missing responsibility and time as inconsistent structure', () => {
    const model = createProcurementModel();
    const receipt = model.entities.find(isFulfillmentConfirmation)!;
    delete receipt.responsibleRoleRef;
    receipt.attributes = receipt.attributes?.filter(
      ({ timeRole }) => !timeRole,
    );
    const { report } = buildFmCheckReport({ model });
    expect(report.consistent).toBe(false);
    expect(report.errors.join('\n')).toContain('responsibleRoleRef');
    expect(report.errors.join('\n')).toContain('confirmed_at');
  });
});
