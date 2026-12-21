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

type ChainStep = ChainSnapshot['steps'][number];
type Invocation = Omit<Parameters<EvidenceChainDebugApi['invoke']>[0], 'id'>;

interface PendingSession {
  id: string;
  input: Omit<ChainStartInput, 'id'>;
  active: boolean;
  busy: boolean;
  roles: Map<string, string>;
  snapshot?: ChainSnapshot;
  report?: ChainRunReport;
}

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
    message: string;
    reveal: boolean;
  };
}
const stub = { mode: 'stub' } as const;

// Start and stop share a preload connection, including across workspace mounts.
// Wait for a started request before stopping it so a late start cannot leak a session.
const lifecycle = new WeakMap<EvidenceChainDebugApi, Promise<void>>();
function enqueue(api: EvidenceChainDebugApi, action: () => Promise<void>) {
  const pending = (lifecycle.get(api) ?? Promise.resolve()).then(action);
  lifecycle.set(api, pending);
  void pending.finally(() => {
    if (lifecycle.get(api) === pending) lifecycle.delete(api);
  });
}

const message = (error: unknown) =>
  error instanceof Error
    ? error.message.replace(
        /^Error invoking remote method '[^']+': Error: /,
        '',
      )
    : String(error);

export function useChainSession({
  api,
  enabled,
  request,
  activeTarget,
  navigationVersion,
  mode,
  visible = true,
  focusEntity,
}: {
  api: EvidenceChainDebugApi;
  enabled: boolean;
  request?: Omit<ChainStartInput, 'id' | 'target'>;
  activeTarget?: ActiveChainTarget;
  navigationVersion?: number;
  mode?: 'sample' | 'positive' | 'negative';
  visible?: boolean;
  focusEntity: (entityId: string, stepRef: string) => void;
}) {
  const [connection, configure] = useState<{ target: ChainTarget }>({
    target: stub,
  });
  const { target } = connection;
  const [resetVersion, setResetVersion] = useState(0);
  const { rootPath, revision, flowId } = request ?? {};
  const [view, setView] = useState<{
    input: PendingSession['input'];
    snapshot?: ChainSnapshot;
    report?: ChainRunReport;
    roles?: ReadonlyMap<string, string>;
    busy: boolean;
    error?: string;
  }>();
  const current = useRef<PendingSession | null>(null);
  const input = useMemo(
    () =>
      enabled &&
      rootPath !== undefined &&
      revision !== undefined &&
      flowId !== undefined
        ? { rootPath, revision, flowId, target: connection.target }
        : undefined,
    [enabled, rootPath, revision, flowId, connection],
  );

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

  useLayoutEffect(() => {
    if (!input) return;
    const session: PendingSession = {
      id: crypto.randomUUID(),
      input,
      active: true,
      busy: true,
      roles: new Map(),
    };
    current.current = session;
    setView({ input, busy: true });
    let started = false;
    enqueue(api, async () => {
      if (!session.active) return;
      started = true;
      try {
        const snapshot = await api.startSession({ ...input, id: session.id });
        if (!session.active) return;
        session.snapshot = snapshot;
        session.busy = false;
        setView({ input, snapshot, busy: false });
      } catch (error) {
        session.busy = false;
        if (session.active)
          setView({ input, busy: false, error: message(error) });
      }
    });
    return () => {
      session.active = false;
      current.current = null;
      if (started)
        enqueue(api, async () => {
          await api.stopSession(session.id).catch(() => undefined);
        });
    };
  }, [api, input]);

  const run = useCallback(
    (
      action: (session: PendingSession, publish: () => void) => Promise<void>,
    ) => {
      const session = current.current;
      if (!session?.snapshot || session.busy || !session.active) return;
      session.busy = true;
      const publish = (error?: string) => {
        if (session.active)
          setView({
            input: session.input,
            snapshot: session.snapshot,
            report: session.report,
            roles: new Map(session.roles),
            busy: session.busy,
            error,
          });
      };
      publish();
      void action(session, publish).then(
        () => {
          session.busy = false;
          publish();
        },
        (error: unknown) => {
          session.busy = false;
          publish(message(error));
        },
      );
    },
    [],
  );
  const reset = useCallback(
    () =>
      run(async (session) => {
        const snapshot = await api.resetSession(session.id);
        if (!session.active) return;
        session.roles.clear();
        session.report = undefined;
        session.snapshot = snapshot;
        setResetVersion((value) => value + 1);
      }),
    [api, run],
  );
  const invoke = useCallback(
    (
      commands: readonly Invocation[],
      onResult?: (request: Invocation, receipt: CallReceipt) => void,
    ) => {
      if (!visible || (mode && mode !== 'negative')) return;
      run(async (session, publish) => {
        for (const request of commands) {
          if (
            !session.active ||
            focusDestination.current.focusScope !== focusScope
          )
            break;
          const step = session.snapshot?.steps.find(
            ({ ref }) => ref === request.stepRef,
          );
          if (!request.caseId || !step?.caseIds.includes(request.caseId))
            return;
          const result = await api.invoke({
            stepRef: request.stepRef,
            caseId: request.caseId,
            id: session.id,
          });
          if (!session.active) return;
          session.snapshot = result.snapshot;
          publish();
          if (focusDestination.current.focusScope === focusScope)
            onResult?.(request, result.receipt);
        }
      });
    },
    [api, focusScope, mode, run, visible],
  );
  const setRole = useCallback((ref: string, roleRef: string) => {
    const session = current.current;
    if (
      session?.busy ||
      !session?.snapshot?.steps
        .find((step) => step.ref === ref)
        ?.allowedRoles.some((role) => role.ref === roleRef)
    )
      return;
    session.roles.set(ref, roleRef);
    const roles = new Map(session.roles);
    setView((view) =>
      view?.input === session.input ? { ...view, roles } : view,
    );
  }, []);
  const focusStep = useCallback(
    (ref: string, entityId: string) => {
      if (!visible || focusDestination.current.focusScope !== focusScope)
        return;
      setFocus({ ref, scope: focusScope });
      focusDestination.current.focusEntity(entityId, ref);
    },
    [focusScope, visible],
  );

  const runTo = useCallback(
    (targetRef: string) => {
      if (
        !visible ||
        (mode && mode !== 'positive') ||
        focusDestination.current.focusScope !== focusScope ||
        !current.current?.snapshot?.steps.some(({ ref }) => ref === targetRef)
      )
        return;
      run(async (session, publish) => {
        const prefix = stepsThrough(session.snapshot?.steps ?? [], targetRef);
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
          flowId: session.input.flowId,
          revision: session.input.revision,
          targetRef,
          rows,
        };
        const updateReport = (stop?: ChainRunReport['stop']) => {
          session.report = { ...report, rows: [...rows], stop };
          publish();
        };
        updateReport();
        for (const [index, row] of rows.entries()) {
          const { ref } = row;
          if (
            !session.active ||
            focusDestination.current.focusScope !== focusScope
          )
            return;
          const step = session.snapshot?.steps.find((item) => item.ref === ref);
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
            if (!session.active) return;
            session.snapshot = result.snapshot;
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
            if (session.active) stop('error', message(error));
            return;
          }
        }
      });
    },
    [api, focusScope, focusStep, mode, run, visible],
  );

  const activeView = input && view?.input === input ? view : undefined;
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
    error,
    report: activeView?.report,
    resetVersion,
    reconnect: () => configure((value) => ({ ...value })),
    target,
    setTarget: (target: ChainTarget) => configure({ target }),
    snapshot,
    revision: activeView?.input.revision,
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
