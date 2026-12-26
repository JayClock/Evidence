import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
  CallReceipt,
  ChainSnapshot,
  ChainStartInput,
  ChainTarget,
  EvidenceChainDebugApi,
} from '@evidence/desktop-contracts/chainDebug';
import { stepsThrough } from './stepsThrough';
import type { ActiveChainTarget } from './chainPlan';
import {
  chainErrorMessage,
  connectChain,
  type SessionView,
} from './chainSessionMachine';

type ChainStep = ChainSnapshot['steps'][number];
type Invocation = Omit<Parameters<EvidenceChainDebugApi['invoke']>[0], 'id'>;

const unknownResult = '执行结果未知，请先核对后端记录。';

export type ChainRunRow = Pick<
  ChainStep,
  'ref' | 'entityId' | 'method' | 'path'
> & {
  receipt?: CallReceipt;
  reused?: boolean;
};

export interface ChainRunReport {
  id: string;
  flowId: string;
  revision: number;
  targetRef: string;
  rows: readonly ChainRunRow[];
  stop?: {
    stepRef: string;
    kind: 'preflight' | 'receipt' | 'error';
    resultUnknown?: boolean;
    message: string;
    reveal: boolean;
  };
}
const stub = { mode: 'stub' } as const;

export function useChainSession({
  api,
  workspaceId,
  enabled,
  request,
  activeTarget,
  navigationVersion,
  mode,
  visible = true,
  focusEntity,
}: {
  api: EvidenceChainDebugApi;
  workspaceId?: string;
  enabled: boolean;
  request?: Omit<ChainStartInput, 'id' | 'target'>;
  activeTarget?: ActiveChainTarget;
  navigationVersion?: number;
  mode?: 'sample' | 'positive' | 'negative';
  visible?: boolean;
  focusEntity: (flowId: string, stepRef: string, entityId: string) => void;
}) {
  const [connection, configure] = useState<{ target: ChainTarget }>({
    target: stub,
  });
  const { target } = connection;
  const [resetVersion, setResetVersion] = useState(0);
  const { rootPath, revision, flowId } = request ?? {};
  const input = useMemo(
    () =>
      enabled &&
      rootPath !== undefined &&
      revision !== undefined &&
      flowId !== undefined
        ? {
            api,
            workspaceId,
            rootPath,
            revision,
            flowId,
            target: connection.target,
          }
        : undefined,
    [api, workspaceId, enabled, rootPath, revision, flowId, connection],
  );
  const [view, setView] = useState<{
    input: NonNullable<typeof input>;
    state: SessionView;
  }>();
  useLayoutEffect(() => {
    if (!input) return;
    const { api, rootPath, revision, flowId, target } = input;
    return connectChain(
      {
        api,
        request: {
          rootPath,
          revision,
          flowId,
          target,
          id: crypto.randomUUID(),
        },
        onReset: () => setResetVersion((value) => value + 1),
      },
      (state) => setView({ input, state }),
    );
  }, [input]);
  const activeView = input && view?.input === input ? view.state : undefined;
  const send = activeView?.send;

  // A new session or playback position supersedes a manually focused chain step.
  const pinnedRef = activeTarget?.ref;
  const pinnedSequence = activeTarget?.sequence;
  const focusScope = useMemo(
    () => ({
      input,
      pinnedRef,
      pinnedSequence,
      navigationVersion,
      visible,
      mode,
    }),
    [input, pinnedRef, pinnedSequence, navigationVersion, visible, mode],
  );
  const focusDestination = useRef({ focusScope, focusEntity });
  useLayoutEffect(() => {
    focusDestination.current = { focusScope, focusEntity };
  }, [focusEntity, focusScope]);
  const [focus, setFocus] = useState<{
    ref: string;
    scope: typeof focusScope;
  }>();
  const focusedStep = focus?.scope === focusScope ? focus.ref : null;

  const reset = useCallback(() => send?.({ type: 'RESET' }), [send]);
  const invoke = useCallback(
    (
      commands: readonly Invocation[],
      onResult?: (request: Invocation, receipt: CallReceipt) => void,
    ) => {
      if (
        !visible ||
        (mode && mode !== 'negative') ||
        focusDestination.current.focusScope !== focusScope
      )
        return;
      send?.({
        type: 'RUN',
        execute: async (session) => {
          let snapshot = session.snapshot;
          for (const request of commands) {
            if (
              !session.active() ||
              focusDestination.current.focusScope !== focusScope
            )
              break;
            const step = snapshot.steps.find(
              ({ ref }) => ref === request.stepRef,
            );
            if (!request.caseId || !step?.caseIds.includes(request.caseId))
              return;
            const result = await api.invoke({
              stepRef: request.stepRef,
              caseId: request.caseId,
              id: session.id,
            });
            if (!session.active()) return;
            snapshot = result.snapshot;
            const error = result.receipt.resultUnknown
              ? unknownResult
              : undefined;
            session.publish({ snapshot, error });
            if (focusDestination.current.focusScope === focusScope)
              onResult?.(request, result.receipt);
            if (error) return;
          }
        },
      });
    },
    [api, focusScope, mode, send, visible],
  );
  const setRole = useCallback(
    (ref: string, roleRef: string) => {
      send?.({ type: 'ROLE', ref, roleRef });
    },
    [send],
  );
  const focusStep = useCallback(
    (ref: string, entityId: string) => {
      if (
        !input ||
        !visible ||
        focusDestination.current.focusScope !== focusScope
      )
        return;
      setFocus({ ref, scope: focusScope });
      focusDestination.current.focusEntity(input.flowId, ref, entityId);
    },
    [focusScope, input, visible],
  );

  const runTo = useCallback(
    (targetRef: string) => {
      if (
        !visible ||
        (mode && mode !== 'positive') ||
        focusDestination.current.focusScope !== focusScope ||
        !input
      )
        return;
      send?.({
        type: 'RUN',
        execute: async (session) => {
          let snapshot = session.snapshot;
          if (!snapshot.steps.some(({ ref }) => ref === targetRef)) return;
          const prefix = stepsThrough(snapshot.steps, targetRef);
          const rows: ChainRunRow[] = prefix.map(
            ({ ref, method, path, entityId }) => ({
              ref,
              method,
              path,
              entityId,
            }),
          );
          const report: ChainRunReport = {
            id: crypto.randomUUID(),
            flowId: input.flowId,
            revision: input.revision,
            targetRef,
            rows,
          };
          const updateReport = (stop?: ChainRunReport['stop']) => {
            session.publish({
              snapshot,
              report: { ...report, rows: [...rows], stop },
              error: stop?.resultUnknown ? unknownResult : undefined,
            });
          };
          updateReport();
          for (const [index, row] of rows.entries()) {
            const { ref } = row;
            if (
              !session.active() ||
              focusDestination.current.focusScope !== focusScope
            )
              return;
            const step = snapshot.steps.find((item) => item.ref === ref);
            if (!step) return;
            const roleRef = session.roles.get(ref);
            if (
              ref !== targetRef &&
              step.receipt?.passed &&
              (!roleRef || roleRef === step.roleRef)
            ) {
              rows[index] = {
                ...row,
                receipt: step.receipt,
                reused: true,
              };
              updateReport();
              continue;
            }
            const stop = (
              kind: NonNullable<ChainRunReport['stop']>['kind'],
              message: string,
            ) => {
              updateReport({
                stepRef: ref,
                kind,
                message,
                resultUnknown:
                  kind === 'error' || rows[index]?.receipt?.resultUnknown,
                reveal: focusDestination.current.focusScope === focusScope,
              });
              focusStep(ref, step.entityId);
            };
            if (ref !== targetRef && step.writeAttempted) {
              const receipt = step.receipt;
              if (!receipt) {
                stop(
                  'preflight',
                  '前置写入已发送，当前无可用回执。请单独确认是否重跑。',
                );
                return;
              }
              rows[index] = { ...row, receipt, reused: true };
              if (receipt.passed)
                stop(
                  'preflight',
                  '前置写入已使用其他身份执行，请单独确认是否重跑。',
                );
              else
                stop(
                  'receipt',
                  receipt.failureDetails ?? '前置写入已执行，验收未通过。',
                );
              return;
            }
            if (!step.url) {
              stop('preflight', '未发现可用的上游链接。');
              return;
            }
            if (
              roleRef &&
              !step.allowedRoles.some(({ ref }) => ref === roleRef)
            ) {
              stop('preflight', '所选调用身份已不可用。');
              return;
            }
            try {
              const result = await api.invoke({
                id: session.id,
                stepRef: ref,
                ...(ref !== targetRef && { prerequisite: true }),
                ...(roleRef && { roleRef }),
              });
              if (!session.active()) return;
              snapshot = result.snapshot;
              rows[index] = { ...row, receipt: result.receipt };
              if (!result.receipt.passed) {
                stop(
                  'receipt',
                  result.receipt.failureDetails ?? '调用或验收断言失败。',
                );
                return;
              }
              updateReport();
            } catch (error) {
              if (session.active()) stop('error', chainErrorMessage(error));
              throw error;
            }
          }
        },
      });
    },
    [api, focusScope, focusStep, input, mode, send, visible],
  );
  const snapshot = activeView?.snapshot;
  const busy = !!input && (!activeView || activeView.busy);
  const error = activeView?.error;
  const roles = activeView?.roles;
  const roleOf = useCallback(
    (step: ChainStep) => roles?.get(step.ref) ?? step.roleRef,
    [roles],
  );
  return {
    enabled,
    busy,
    canReset: activeView?.canReset ?? false,
    error,
    report: activeView?.report,
    resetVersion,
    reconnect: () => configure((value) => ({ ...value })),
    target,
    setTarget: (target: ChainTarget) => configure({ target }),
    snapshot,
    revision: input?.revision,
    focusedStep,
    focusStep,
    invoke,
    runTo,
    reset,
    roleOf,
    setRole,
    runLabel: chainRunLabel,
  };
}

export type ChainSession = ReturnType<typeof useChainSession>;

const chainRunLabel = (step: ChainStep) =>
  !step.url
    ? '▶ 运行至此'
    : step.receipt || step.writeAttempted
      ? '↻ 重跑'
      : '▶ 运行';
