import {
  evaluateFmCheckContract,
  type StageGateReport,
} from '@evidence/model-core';

/**
 * The downstream hand-off gate.
 *
 * The gate consumes a *saved* FM check report, not the live model: it is the
 * moment a scope stops being under discussion and becomes something a contract
 * can be derived from using the checked scopes and digest.
 */

const unique = <TItem>(values: readonly TItem[]): TItem[] => [
  ...new Set(values),
];

export interface StageGateInput {
  target: 'api';
  /** The saved `check_fm` report the gate consumes. */
  fmCheck: unknown;
  scopes: readonly string[];
}

/** Decides whether a checked scope may be handed to the next stage. */
export const checkNativeStageGate = (
  input: StageGateInput,
): StageGateReport => {
  const errors: string[] = [];

  if (input.scopes.length === 0) {
    errors.push(
      'no scope supplied; downstream never consumes an unbounded model',
    );
  }

  const fm = evaluateFmCheckContract(input.fmCheck, {
    requiredScopes: input.scopes,
    requireComplete: true,
  });
  errors.push(...fm.errors);
  if (fm.stale && !fm.errors.length) errors.push('FM check evidence is stale');

  return {
    passed: errors.length === 0,
    target: input.target,
    scopeRefs: [...input.scopes],
    errors: unique(errors),
  };
};
