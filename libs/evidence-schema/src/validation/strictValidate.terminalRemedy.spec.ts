import { describe, expect, it } from 'vitest';
import {
  baseDocument,
  standardTimes,
} from '../../tests/support/strictValidation.js';
import { RelationshipASTSchema } from '../model/relationship.js';
import { DomainModelDocumentSchema } from './strictValidate.js';

const edge = {
  type: 'relationship',
  kind: 'references',
  flowKind: 'escalation',
  terminalRemedyKind: 'lawsuit',
  id: 'relation.handoff',
  sourceRef: '1bc5264d-d2f2-5ef5-ac18-304e9ee476fc',
  targetRef: '05d382d1-d743-5da3-8985-3f8277790a2c',
  notes: '将退款争议移交法务。',
  label: '移交法务',
} as const;

const modelWithHandoff = () => {
  const model = baseDocument();
  model.entities.push({
    type: 'entity',
    category: 'evidence',
    kind: 'other_evidence',
    id: edge.sourceRef,
    key: 'evidence.handoff',
    name: 'Litigation Referral',
    label: '诉讼移交记录',
    contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
    responsibleRoleRef: '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
    attributes: standardTimes('other_evidence'),
  });
  model.relationships.push({ ...edge });
  return model;
};

describe('terminal breach outcomes', () => {
  it('accepts a hand-off record without requiring a litigation fulfillment pair', () => {
    const model = modelWithHandoff();
    expect(DomainModelDocumentSchema.safeParse(model).success).toBe(true);
  });

  it('rejects terminal metadata on ordinary links', () => {
    for (const flowKind of [undefined, 'primary', 'breach_compensation']) {
      expect(
        RelationshipASTSchema.safeParse({ ...edge, flowKind }).success,
      ).toBe(false);
    }
    expect(
      RelationshipASTSchema.safeParse({ ...edge, kind: 'plays_role' }).success,
    ).toBe(false);
  });

  it('rejects linking a terminal hand-off to anything but the failed request', () => {
    const model = modelWithHandoff();
    model.relationships[0] = {
      ...edge,
      sourceRef: edge.targetRef,
      targetRef: edge.sourceRef,
    };
    expect(() => DomainModelDocumentSchema.parse(model)).toThrow(
      '被违约的履约请求',
    );
  });
});
