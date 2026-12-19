import type { AcceptanceRunReport } from '@evidence/acceptance/runner';
import { acceptanceTiers } from '@evidence/acceptance-compiler';
export interface AcceptanceReport {
  readonly passed: boolean;
  readonly targetUrl: string;
  readonly asOf?: string;
  readonly totalDurationMs: number;
  readonly suites: readonly AcceptanceRunReport[];
  readonly gate?: 'regression' | 'dod';
  /** WIP is explicit and never changes passed:false into a green test. */
  readonly pending?: boolean;
}
export function summarizeTiers(report: AcceptanceReport) {
  return acceptanceTiers.map((tier) => {
    const totals = { tier, passed: 0, failed: 0, skipped: 0, total: 0 };
    for (const { tiers } of report.suites) {
      totals.passed += tiers[tier].passed;
      totals.failed += tiers[tier].failed;
      totals.skipped += tiers[tier].skipped;
      totals.total += tiers[tier].total;
    }
    return totals;
  });
}
