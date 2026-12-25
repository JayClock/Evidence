import type {
  CallReceipt,
  ChainSnapshot,
  ChainTarget,
} from '@evidence/desktop-contracts/chainDebug';

export type AcceptanceReceipt = Readonly<
  Pick<CallReceipt, 'passed' | 'skipped' | 'status' | 'resultUnknown'> & {
    requestRef?: string;
  }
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
  readonly target?:
    | { mode: 'stub' }
    | { mode: 'backend'; stubContexts: ReadonlySet<string> };
}

function summarize({
  passed,
  skipped,
  status,
  resultUnknown,
}: CallReceipt): AcceptanceReceipt {
  return {
    passed,
    skipped,
    ...(status !== undefined && { status }),
    ...(resultUnknown && { resultUnknown }),
  };
}

export function receiptSource(
  target: AcceptanceReceipts['target'],
  contextId: string | undefined,
) {
  if (target?.mode === 'stub') return 'stub';
  if (target?.mode === 'backend' && contextId)
    return target.stubContexts.has(contextId) ? 'stub' : 'backend';
  return undefined;
}

/** Extracts display-only outcomes from the current session. */
export function acceptanceReceipts(
  snapshot: ChainSnapshot | null | undefined,
  target?: ChainTarget,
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
        receipt.flow === id
          ? [[id, { ...summarize(receipt), requestRef: receipt.name }] as const]
          : [],
      ),
    ),
    ...(target && {
      target:
        target.mode === 'stub'
          ? target
          : {
              mode: 'backend',
              stubContexts: new Set(
                Object.entries(target.stubMap ?? {}).flatMap(
                  ([contextId, address]) =>
                    address === null ? [contextId] : [],
                ),
              ),
            },
    }),
  };
}
