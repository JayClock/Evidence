import { Environment } from '@marcbachmann/cel-js';

function sum(values: readonly bigint[]) {
  let total = 0n;
  for (const value of values) {
    if (typeof value !== 'bigint')
      throw new TypeError('sum() requires CEL int elements');
    total += value;
  }
  if (total < -(1n << 63n) || total >= 1n << 63n)
    throw new RangeError('sum() result exceeds CEL int range');
  return total;
}

/** Keep rule-local declarations isolated while sharing the runtime vocabulary. */
export function createCelEnvironment(
  options: ConstructorParameters<typeof Environment>[0],
) {
  return new Environment(options).registerFunction({
    name: 'sum',
    receiverType: 'list',
    returnType: 'int',
    description: 'Add a list of CEL int values; an empty list sums to zero.',
    params: [],
    handler: sum,
  });
}
