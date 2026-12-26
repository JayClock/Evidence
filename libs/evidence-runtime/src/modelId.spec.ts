import { expect, it } from 'vitest';
import { deriveModelId } from './modelId.js';

it('derives an id the manifest grammar accepts', () => {
  expect(deriveModelId('Product Procurement')).toBe('product-procurement');
  expect(deriveModelId('   ')).toMatch(/^model-[a-z0-9]+$/);
  expect(deriveModelId('采购模型', 1_700_000_000_000)).toMatch(
    /^model-[a-z0-9]+$/,
  );
});
