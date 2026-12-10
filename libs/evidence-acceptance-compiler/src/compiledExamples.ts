import type { DeliveryExample } from '@evidence/api/delivery';
import type { AcceptanceProjection } from './types.js';

/** Publish only example facts owned by a compiled prefix, filling service defaults from the compiler. */
export function projectCompiledExample({
  exampleValues,
}: Pick<AcceptanceProjection, 'exampleValues'>) {
  return (example: DeliveryExample): DeliveryExample | false => {
    const value = exampleValues.get(`${example.storyId}#${example.stepId}`);
    return value
      ? { ...example, value: { ...value, ...example.value } }
      : false;
  };
}
