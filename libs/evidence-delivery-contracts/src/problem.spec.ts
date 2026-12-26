import { describe, expect, it } from 'vitest';
import {
  DYNAMIC_PROBLEM_CONTRACTS,
  FIXED_PROBLEM_CONTRACTS,
  PROBLEM_CONTRACTS,
  ownershipRejectionContract,
  problemCategories,
  problemCodes,
} from './index.js';
import { RULE_REJECTION_CONTRACT } from '@evidence/schema';

describe('problem contracts', () => {
  it('covers every code in its status and category lookups', () => {
    expect(problemCodes).toHaveLength(19);
    expect(problemCodes).toEqual(Object.keys(PROBLEM_CONTRACTS));
    expect(problemCodes).toEqual(Object.keys(problemCategories));
    expect(Object.keys(FIXED_PROBLEM_CONTRACTS)).toHaveLength(16);
    expect(Object.keys(DYNAMIC_PROBLEM_CONTRACTS)).toHaveLength(3);
    for (const code of problemCodes)
      expect(problemCategories[code]).toBe(PROBLEM_CONTRACTS[code].category);
  });

  it('accepts all rule rejection status and code pairs', () => {
    for (const { code, status } of Object.values(RULE_REJECTION_CONTRACT)) {
      const contract = PROBLEM_CONTRACTS[code];
      if ('status' in contract) expect(contract.status).toBe(status);
      else expect(contract.allowedStatuses).toContain(status);
    }
  });

  it.each([
    [403, 'role.forbidden'],
    [404, 'resource.missing'],
  ] as const)('resolves ownership status %i to %s', (status, code) => {
    expect(ownershipRejectionContract(status)).toEqual({ status, code });
  });
});
