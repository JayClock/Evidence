import { expect, it } from 'vitest';
import { caseChecks } from './caseChecks.js';
import EvidenceProvider from '../promptfoo/evidenceProvider.js';

it.each([
  { draftDependencies: false },
  { activationReceipt: false },
  { draftDependencies: true, growthSequence: ['grow_contract'] },
  { receiptRecovery: true },
  { receiptRecovery: true, noTurnError: true },
  { reviewAssumptionPatterns: ['test'] },
  { assumptionReview: true },
  { decisionReview: true },
  { decisionReview: { impact: 'critical' } },
  { reviewEvidence: {} },
  { reviewEvidence: { mode: 'unknown' } },
  { reviewEvidence: { mode: 'alternateAcceptance', extra: true } },
  {},
  { typo: true },
  { fulfillmentTopology: { minTimeWindowRules: 1 } },
  {
    perTurnChecks: [
      {
        turn: 1,
        staged: {
          assumptionDecision: {
            id: 'x',
            status: 'user_confirmed',
            choice: 'x',
            extra: 1,
          },
        },
      },
    ],
  },
  {
    perTurnChecks: [
      { turn: 1, openAssumptionId: 'one' },
      { turn: 1, openAssumptionId: 'two' },
    ],
  },
  { requiredTools: [] },
  { temporalBehavior: { mode: 'freeChange', hours: 24, actions: [] } },
  {
    temporalBehavior: {
      mode: 'freeChange',
      hours: 24,
      actions: ['cancel', 'cancel'],
    },
  },
  { temporalBehavior: { mode: 'month' } },
  { temporalBehavior: { mode: 'dailyArrears', hours: 24 } },
])('rejects unsupported checks %j', (checks) =>
  expect(caseChecks.safeParse(checks).success).toBe(false),
);
it('validates nested checks before invoking the agent', async () => {
  const provider = new EvidenceProvider({ config: { captureTrace: false } });
  await expect(
    provider.callApi('fixture', {
      prompt: { raw: 'fixture', label: 'test' },
      vars: { checks: { perTurnChecks: [{ turn: 1, typo: true }] } },
    }),
  ).rejects.toThrow('typo');
});
