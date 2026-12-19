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
  focusEntity,
}: {
  api: EvidenceChainDebugApi;
  enabled: boolean;
  request?: Omit<ChainStartInput, 'id' | 'target'>;
  activeTarget?: ActiveChainTarget;
  navigationVersion?: number;
  focusEntity: (entityId: string) => void;
}) {
  const [target, setTarget] = useState<ChainTarget>(stub);
  const { rootPath, revision, flowId } = request ?? {};
  const [view, setView] = useState<{
    input: PendingSession['input'];
    snapshot?: ChainSnapshot;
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
        ? { rootPath, revision, flowId, target }
        : undefined,
    [enabled, rootPath, revision, flowId, target],
  );

  // A new session or playback position supersedes a manually focused chain step.
  const pinnedRef = activeTarget?.ref;
  const pinnedSequence = activeTarget?.sequence;
  const focusScope = useMemo(
    () => ({ input, pinnedRef, pinnedSequence, navigationVersion }),
    [input, pinnedRef, pinnedSequence, navigationVersion],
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
      action: (
        session: PendingSession,
        update: (snapshot: ChainSnapshot) => void,
      ) => Promise<void>,
    ) => {
      const session = current.current;
      if (!session?.snapshot || session.busy || !session.active) return;
      session.busy = true;
      const publish = (error?: string) => {
        if (session.active)
          setView({
            input: session.input,
            snapshot: session.snapshot,
            roles: new Map(session.roles),
            busy: session.busy,
            error,
          });
      };
      publish();
      void action(session, (snapshot) => {
        session.snapshot = snapshot;
        publish();
      }).then(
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
      run(async (session, update) => {
        const snapshot = await api.resetSession(session.id);
        session.roles.clear();
        update(snapshot);
      }),
    [api, run],
  );
  const invoke = useCallback(
    (
      commands: readonly Invocation[],
      onResult?: (request: Invocation, receipt: CallReceipt) => void,
    ) =>
      run(async (session, update) => {
        for (const request of commands) {
          if (!session.active) break;
          const roleRef = request.caseId
            ? undefined
            : (request.roleRef ?? session.roles.get(request.stepRef));
          const result = await api.invoke({
            ...request,
            ...(roleRef && { roleRef }),
            id: session.id,
          });
          if (!session.active) return;
          update(result.snapshot);
          onResult?.(request, result.receipt);
        }
      }),
    [api, run],
  );
  const setRole = useCallback((ref: string, roleRef: string) => {
    const session = current.current;
    if (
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
      if (focusDestination.current.focusScope !== focusScope) return;
      setFocus({ ref, scope: focusScope });
      focusDestination.current.focusEntity(entityId);
    },
    [focusScope],
  );

  const runTo = useCallback(
    (targetRef: string, targetRole?: string) =>
      run(async (session, update) => {
        for (const { ref } of stepsThrough(
          session.snapshot?.steps ?? [],
          targetRef,
        )) {
          if (!session.active) return;
          const step = session.snapshot?.steps.find((item) => item.ref === ref);
          if (!step || (ref !== targetRef && step.receipt?.passed)) continue;
          const roleRef =
            (ref === targetRef ? targetRole : undefined) ??
            session.roles.get(ref);
          try {
            if (!step.url) throw new Error(`${ref}：未发现可用的上游链接。`);
            const result = await api.invoke({
              id: session.id,
              stepRef: ref,
              ...(roleRef && { roleRef }),
            });
            if (!session.active) return;
            update(result.snapshot);
            if (result.receipt.passed) continue;
          } catch (error) {
            if (session.active) focusStep(ref, step.entityId);
            throw error;
          }
          focusStep(ref, step.entityId);
          return;
        }
      }),
    [api, focusStep, run],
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
    target,
    setTarget,
    snapshot,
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
  !step.url ? '▶ 运行至此' : step.receipt ? '↻ 重跑' : '▶ 运行';
