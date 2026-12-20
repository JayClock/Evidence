import type {
  CallReceipt,
  ChainSnapshot,
} from '@evidence/desktop-contracts/chainDebug';

export type AcceptanceReceipt = Readonly<
  Pick<CallReceipt, 'passed' | 'skipped' | 'status'>
>;
type Step = ChainSnapshot['steps'][number];

export interface AcceptanceReceipts {
  readonly flowId: string;
  readonly steps: readonly (Readonly<
    Pick<Step, 'ref' | 'routeId' | 'method' | 'path'>
  > & {
    readonly caseIds: readonly string[];
    readonly receipt?: AcceptanceReceipt;
  })[];
  readonly caseReceipts: ReadonlyMap<string, AcceptanceReceipt>;
}

function summarize({
  passed,
  skipped,
  status,
}: CallReceipt): AcceptanceReceipt {
  return { passed, skipped, ...(status !== undefined && { status }) };
}

/** Extracts display-only outcomes from the current session. */
export function acceptanceReceipts(
  snapshot: ChainSnapshot | null | undefined,
): AcceptanceReceipts | null {
  if (!snapshot) return null;
  return {
    flowId: snapshot.flowId,
    steps: snapshot.steps.map(
      ({ ref, routeId, method, path, caseIds, receipt }) => ({
        ref,
        routeId,
        method,
        path,
        caseIds: [...caseIds],
        ...(receipt?.flow === snapshot.flowId &&
          receipt.name === ref && { receipt: summarize(receipt) }),
      }),
    ),
    caseReceipts: new Map(
      Object.entries(snapshot.caseReceipts).flatMap(([id, receipt]) =>
        receipt.flow === id ? [[id, summarize(receipt)] as const] : [],
      ),
    ),
  };
}
