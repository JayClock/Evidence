import type { AttributeAST, ValueType } from '@evidence-poc/evidence-schema';

/** One alias the CEL expression may read, with the attributes it exposes. */
export interface CelCandidate {
  alias: string;
  label: string;
  /** Modeled object the alias binds; absent for runtime value bindings. */
  ref?: string;
  valueType?: ValueType;
  cardinality?: 'one' | 'many';
  attributes: readonly Pick<AttributeAST, 'name' | 'label' | 'valueType'>[];
}
