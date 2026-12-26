import { expect, it } from 'vitest';
import {
  baseDocument,
  expectIssue,
  publishedSchema,
  validate,
} from '../../tests/support/strictValidation.js';
import {
  CapabilityOperationSchema,
  type RoleEntityAST,
} from '@evidence/schema';

const field = {
  name: 'price',
  label: '价格',
  meaning: '核定单价',
  valueType: 'int' as const,
};
function fixture() {
  const model = baseDocument();
  const evidence = model.entities.find(
    (e) => e.category === 'evidence' && e.kind === 'fulfillment_request',
  )!;
  const role: RoleEntityAST = {
    type: 'entity',
    category: 'role',
    kind: 'domain',
    id: '05d382d1-d743-5da3-8985-3f8277790a29',
    key: 'pricing',
    name: 'Pricing',
    label: '定价',
    contextRef: 'contextRef' in evidence ? evidence.contextRef! : '',
    capabilities: [
      CapabilityOperationSchema.parse({
        name: 'quote',
        label: '核价',
        description: '取得核定价格',
        inputs: [],
        outputs: [field],
      }),
    ],
  };
  model.entities.push(role);
  model.relationships.push({
    type: 'relationship',
    id: 'relation.pricing',
    kind: 'references',
    sourceRef: evidence.id,
    targetRef: role.id,
    label: '核价',
  });
  const source = {
    kind: 'capability-output' as const,
    roleRef: role.id,
    operation: 'quote',
    output: 'price',
  };
  evidence.attributes!.push({ ...field, required: false, source });
  return { model, evidence, role, source };
}
it('accepts an attached, typed output in the model and published entity schemas', () => {
  const { model, role, evidence } = fixture();
  expect(validate(model).issues).toEqual([]);
  const schema = publishedSchema('entity');
  expect(schema(role)).toBe(true);
  expect(schema(evidence)).toBe(true);
});
it('validates the same-object identity and matched field types for replay observations', () => {
  const { model, role, evidence } = fixture();
  const op = role.capabilities![0]!;
  op.outputs.push(
    { ...op.outputs[0]!, name: 'price_before' },
    { ...op.outputs[0]!, name: 'product_id', valueType: 'id' },
  );
  const binding = {
    entityRef: evidence.id,
    field: 'price',
    instanceIdOutput: 'product_id',
    beforeOutput: 'price_before',
    afterOutput: 'price',
  };
  op.storyStateChanges = [binding];
  expect(validate(model).issues).toEqual([]);
  expect(publishedSchema('entity')(role)).toBe(true);
  binding.instanceIdOutput = 'price_before';
  expectIssue(model, 'role.capability.storyStateChange');
  binding.instanceIdOutput = 'product_id';
  binding.field = 'missing';
  expectIssue(model, 'role.capability.storyStateChange');
});

it('requires contracts on referenced boundary roles, restricts ownership and checks duplicate names', () => {
  const { model, role } = fixture();
  role.capabilities!.push(role.capabilities![0]!);
  expectIssue(model, 'role.capability.duplicate');
  role.kind = 'party';
  expectIssue(model, 'role.capability.forbidden');
  role.kind = 'domain';
  delete role.capabilities;
  expectIssue(model, 'role.capability.required');
});
it('validates the relation, operation, output type and exclusive producer', () => {
  const { model, source, evidence } = fixture();
  const attr = evidence.attributes!.at(-1)!;
  attr.derivedByRuleRef = 'rule.test';
  expectIssue(model, 'attribute.capabilitySource.conflict');
  delete attr.derivedByRuleRef;
  attr.valueType = 'bool';
  expectIssue(model, 'attribute.capabilitySource.type');
  source.operation = 'missing';
  expectIssue(model, 'attribute.capabilitySource.unresolved');
  model.relationships.pop();
  expectIssue(model, 'attribute.capabilitySource.unlinked');
  source.roleRef = evidence.id;
  expectIssue(model, 'attribute.capabilitySource.role');
});
