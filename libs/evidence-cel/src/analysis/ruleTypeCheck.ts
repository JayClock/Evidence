import type { DomainModelDocument, RuleAST } from '@evidence/schema';

import { createCelEnvironment } from '../engine/environment.js';
import { CEL_TYPE_NAMES } from '../values/codec.js';

/** Type-check against the authored aliases, including element types in CEL macros. */
export function analyzeRule(
  model: Pick<DomainModelDocument, 'entities'>,
  rule: RuleAST,
): string | undefined {
  // Entities and money are JSON records and can contain values of different types.
  const env = createCelEnvironment({ homogeneousAggregateLiterals: false });
  const writing =
    rule.trigger?.event === 'before_write' ||
    rule.trigger?.event === 'on_write';
  const entityTypes = new Map<string, string>();
  try {
    if (writing)
      for (const key of ['previous', 'next', 'operation'])
        if (!Object.hasOwn(rule.bindings, key))
          env.registerVariable(key, key === 'operation' ? 'string' : 'dyn');
    for (const [alias, binding] of Object.entries(rule.bindings)) {
      if (writing && 'ref' in binding) {
        env.registerVariable(
          alias,
          binding.cardinality === 'many' ? 'list<dyn>' : 'dyn',
        );
        continue;
      }
      if ('type' in binding) {
        env.registerVariable(alias, CEL_TYPE_NAMES[binding.type]);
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
            CEL_TYPE_NAMES[attribute.valueType ?? 'dynamic'],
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
    const expected = CEL_TYPE_NAMES[rule.resultType];
    if (actual === expected || actual === 'dyn' || expected === 'dyn') return;
    if (expected === 'double' && (actual === 'int' || actual === 'uint'))
      return;
    if (expected === 'map' && actual?.startsWith('fm.Entity')) return;
    return `CEL returns ${checked.type}, expected ${rule.resultType}.`;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
