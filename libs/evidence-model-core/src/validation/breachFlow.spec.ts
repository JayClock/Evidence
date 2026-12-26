import { describe, expect, it } from 'vitest';
import { RelationshipASTSchema } from '@evidence/schema';
import { strictValidateDomainModel } from './strictValidate.js';
import { createProcurementModel } from '../testing/modelFixture.js';
const breachIssues = (model: ReturnType<typeof createProcurementModel>) =>
  strictValidateDomainModel(model).issues.filter(({ code }) =>
    code.startsWith('relationship.breachFlow'),
  );

describe('explicit breach paths', () => {
  it('does not materialize defaults or infer breach semantics from names', () => {
    const model = createProcurementModel();
    const edge = model.relationships[0]!;
    expect(RelationshipASTSchema.parse(edge)).toEqual(edge);
    model.entities[0]!.label = '超时赔偿';
    expect(breachIssues(model)).toEqual([]);
    expect(
      RelationshipASTSchema.safeParse({ ...edge, flowKind: 'unknown' }).success,
    ).toBe(false);
  });
  it('requires a new request to reference the breached request', () => {
    const model = createProcurementModel();
    model.relationships[0]!.flowKind = 'breach_compensation';
    expect(breachIssues(model)).toContainEqual(
      expect.objectContaining({
        message: expect.stringContaining('被违约的履约请求'),
      }),
    );
    model.relationships[1]!.flowKind = 'breach_compensation';
    expect(breachIssues(model)).toContainEqual(
      expect.objectContaining({
        message: expect.stringContaining('新的履约请求'),
      }),
    );
  });
  it('checks compensation closure and cycles without guessing legal outcomes', () => {
    const model = createProcurementModel();
    const original = model.entities.find(
      (item) => item.id === '186b3e07-8be8-5cea-ad93-f899c416d066',
    )!;
    model.entities.push({
      ...original,
      id: '03f0f473-b8f8-5527-a109-5596eb59911d',
      key: 'request.compensation',
      label: '违约补偿',
    });
    model.relationships.push({
      type: 'relationship',
      id: 'relation.compensation',
      kind: 'references',
      sourceRef: '03f0f473-b8f8-5527-a109-5596eb59911d',
      targetRef: original.id,
      label: '补偿原请求',
      flowKind: 'breach_compensation',
    });
    expect(breachIssues(model)).toEqual([]);
    expect(strictValidateDomainModel(model).issues).toContainEqual(
      expect.objectContaining({
        code: 'entity.fulfillmentContract.required',
        objectId: '03f0f473-b8f8-5527-a109-5596eb59911d',
      }),
    );
    model.relationships.push({
      ...model.relationships.at(-1)!,
      id: 'relation.cycle',
      sourceRef: original.id,
      targetRef: '03f0f473-b8f8-5527-a109-5596eb59911d',
    });
    expect(breachIssues(model)).toContainEqual(
      expect.objectContaining({ code: 'relationship.breachFlow.cycle' }),
    );
  });
  it('requires an accountable escalation record with a named endpoint', () => {
    const model = createProcurementModel();
    const edge = model.relationships.find(
      (item) => item.sourceRef === 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
    )!;
    edge.flowKind = 'escalation';
    expect(breachIssues(model)).toContainEqual(
      expect.objectContaining({ code: 'relationship.breachFlow.invalid' }),
    );
    edge.notes = '移交争议处理专员；凭证仅证明受理，不代表法院裁定。';
    expect(breachIssues(model)).toEqual([]);
  });
});
