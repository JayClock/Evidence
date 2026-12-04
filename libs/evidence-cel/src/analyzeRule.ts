import type {
  DomainModelDocument,
  RuleAST,
  ValueType,
} from '@evidence-poc/evidence-schema';
import { Environment } from '@marcbachmann/cel-js';

/** CEL types at the model's JSON evaluation boundary (see transientSandbox). */
const celTypes: Record<ValueType, string> = {
  bool: 'bool',
  int: 'int',
  uint: 'uint',
  double: 'double',
  decimal: 'double',
  string: 'string',
  bytes: 'string',
  timestamp: 'google.protobuf.Timestamp',
  duration: 'google.protobuf.Duration',
  date: 'string',
  money: 'map',
  enum: 'string',
  id: 'string',
  list: 'list',
  map: 'map',
  dynamic: 'dyn',
};

/** Type-check against the authored aliases, including element types in CEL macros. */
export function analyzeRule(
  model: Pick<DomainModelDocument, 'entities'>,
  rule: RuleAST,
): string | undefined {
  // Entities and money are JSON records and can contain values of different types.
  const env = new Environment({ homogeneousAggregateLiterals: false });
  const entityTypes = new Map<string, string>();
  try {
    for (const [alias, binding] of Object.entries(rule.bindings)) {
      if ('type' in binding) {
        env.registerVariable(alias, celTypes[binding.type]);
        continue;
      }
      let name = entityTypes.get(binding.ref);
      if (!name) {
        const entity = model.entities.find(({ id }) => id === binding.ref);
        if (!entity) return `Unknown entity '${binding.ref}' for '${alias}'.`;
        name = `fm.Entity${entityTypes.size}`;
        const fields = Object.fromEntries(
          (entity.attributes ?? []).map((attribute) => [
            attribute.name,
            celTypes[attribute.valueType ?? 'dynamic'],
          ]),
        );
        // This environment only checks declarations. Values at runtime are plain JSON objects.
        env.registerType(name, { ctor: class {}, fields });
        env.registerOperator(`string in ${name}: bool`, (key, record) =>
          Object.hasOwn(record, key),
        );
        env.registerOperator(`${name} == null: bool`, (a, b) => a === b);
        entityTypes.set(binding.ref, name);
      }
      env.registerVariable(
        alias,
        binding.cardinality === 'many' ? `list<${name}>` : name,
      );
    }
    const checked = env.check(rule.expression);
    if (!checked.valid)
      return checked.error?.message ?? 'Invalid CEL expression.';
    const actual = checked.type?.split('<')[0];
    const expected = celTypes[rule.resultType];
    if (actual === expected || actual === 'dyn' || expected === 'dyn') return;
    if (expected === 'double' && (actual === 'int' || actual === 'uint'))
      return;
    if (expected === 'map' && actual?.startsWith('fm.Entity')) return;
    return `CEL returns ${checked.type}, expected ${rule.resultType}.`;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
