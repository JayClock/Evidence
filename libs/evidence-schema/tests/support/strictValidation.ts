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
  const request = requireEvidence(
    document,
    '05d382d1-d743-5da3-8985-3f8277790a2c',
  );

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
    contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
    bindings: {
      request: { ref: '05d382d1-d743-5da3-8985-3f8277790a2c' },
      contract: { ref: '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4' },
    },
    expression: 'contract.quantity * 100',
    resultType: 'money',
    target: {
      entityRef: '05d382d1-d743-5da3-8985-3f8277790a2c',
      attribute: 'derived_total',
    },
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
    id: 'c9cfedf7-fbe5-5670-a2c7-5055f660708e',
    key: 'evidence.test',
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
