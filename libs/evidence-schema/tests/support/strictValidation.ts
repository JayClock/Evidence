import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { expect } from 'vitest';
import {
  strictValidateDomainModel,
  createEmptyDomainModel,
  type AttributeAST,
  type EvidenceEntityAST,
  type DomainModelDocument,
  type ValidationCode,
} from '../../src/index.js';
import { loadFixtureModel, requireEvidence } from './fixtures.js';

export const validate = strictValidateDomainModel;
export const baseDocument = () => loadFixtureModel();
export const expectIssue = (document: unknown, code: ValidationCode) => {
  const result = validate(document);
  expect(result.valid).toBe(false);
  expect(result.issues).toContainEqual(expect.objectContaining({ code }));
  return result;
};

export const withDerivation = (): DomainModelDocument => {
  const document = baseDocument();
  const request = requireEvidence(document, 'request.payment');

  request.attributes?.push({
    name: 'derived_total',
    label: '派生应付金额',
    meaning: '按采购数量与协议单价派生',
    valueType: 'money',
    required: true,
    keyData: true,
    derivedByRuleRef: 'rule.payment-total',
  });
  document.rules.push({
    type: 'rule',
    id: 'rule.payment-total',
    kind: 'derivation',
    label: '应付金额派生',
    description: '按协议数量与单价派生应付金额。',
    contextRef: 'context.product-procurement',
    bindings: {
      request: { ref: 'request.payment' },
      contract: { ref: 'contract.product-procurement' },
    },
    expression: 'contract.quantity * 100',
    resultType: 'money',
    target: { entityRef: 'request.payment', attribute: 'derived_total' },
  });

  return document;
};

export const publishedSchema = (name: 'entity' | 'relationship') =>
  new Ajv2020({ strict: false }).compile(
    JSON.parse(
      readFileSync(
        new URL(`../../schemas/${name}.schema.json`, import.meta.url),
        'utf8',
      ),
    ),
  );

const validateEntityJson = publishedSchema('entity');
export const checkEvidenceAttributes = (
  kind: EvidenceEntityAST['kind'],
  attributes: AttributeAST[],
  valid: boolean,
) => {
  const entity: EvidenceEntityAST = {
    type: 'entity',
    category: 'evidence',
    kind,
    id: 'evidence.test',
    name: 'Test',
    label: '测试',
    attributes,
  };
  const result = validate({
    ...createEmptyDomainModel(),
    entities: [entity],
  });
  expect(result.valid, JSON.stringify(result.issues)).toBe(valid);
  expect(
    validateEntityJson(entity),
    JSON.stringify(validateEntityJson.errors),
  ).toBe(valid);
  return result.issues;
};
