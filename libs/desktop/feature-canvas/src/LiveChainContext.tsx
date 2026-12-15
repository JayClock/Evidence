import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  projectLiveChainOverlay,
  type ApiNetworkProjection,
  type LiveChainOverlaySnapshot,
} from '@evidence/canvas-interaction';
import type { DomainGraph } from '@evidence/model-core';
import type {
  CallReceipt,
  ChainSnapshot,
  ChainStartInput,
  ChainTarget,
  EvidenceChainDebugApi,
} from '@evidence/desktop-contracts/chainDebug';

type ChainStep = ChainSnapshot['steps'][number];
type Invocation = Omit<Parameters<EvidenceChainDebugApi['invoke']>[0], 'id'>;

function stepsThrough(steps: readonly ChainStep[], targetRef: string) {
  const required = new Set([targetRef]);
  // Walk the compiled topological order backwards to collect only ancestors.
  for (const step of [...steps].reverse()) {
    if (!required.has(step.ref)) continue;
    for (const ref of step.dependencies) required.add(ref);
    if (step.navigation.kind !== 'entry')
      required.add(step.navigation.fromStepRef);
  }
  // Domain seeds may be dependencies, but are not invocable steps.
  return steps.filter((step) => required.has(step.ref));
}
interface PendingSession {
  id: string;
  input: Omit<ChainStartInput, 'id'>;
  active: boolean;
  busy: boolean;
  roles: Map<string, string>;
  snapshot?: ChainSnapshot;
}
export interface LiveChainValue {
  enabled: boolean;
  busy: boolean;
  error?: string;
  target: ChainTarget;
  setTarget: (target: ChainTarget) => void;
  snapshot?: ChainSnapshot;
  overlay?: LiveChainOverlaySnapshot;
  focusedStep: string | null;
  focusStep: (ref: string, entityId: string) => void;
  stepOf: (entityId: string, preferredRef?: string) => ChainStep | undefined;
  invoke: (
    commands: readonly Invocation[],
    onResult?: (request: Invocation, receipt: CallReceipt) => void,
  ) => void;
  runTo: (stepRef: string, roleRef?: string) => void;
  reset: () => void;
  roleOf: (step: ChainStep) => string;
  setRole: (ref: string, roleRef: string) => void;
}

const stub = { mode: 'stub' } as const;
const noop = () => undefined;
const LiveChainContext = createContext<LiveChainValue>({
  enabled: false,
  busy: false,
  target: stub,
  setTarget: noop,
  focusedStep: null,
  focusStep: noop,
  stepOf: noop,
  invoke: noop,
  runTo: noop,
  reset: noop,
  roleOf: (step) => step.roleRef,
  setRole: noop,
});
const message = (error: unknown) =>
  error instanceof Error
    ? error.message.replace(
        /^Error invoking remote method '[^']+': Error: /,
        '',
      )
    : String(error);

export function LiveChainProvider({
  api,
  enabled,
  request,
  graph,
  network,
  activeFlowStep,
  focusEntity,
  children,
}: {
  api: EvidenceChainDebugApi;
  enabled: boolean;
  request?: Omit<ChainStartInput, 'id' | 'target'>;
  graph: DomainGraph;
  network?: ApiNetworkProjection;
  activeFlowStep?: number | null;
  focusEntity: (entityId: string, stepRef: string) => void;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<ChainTarget>(stub);
  const [view, setView] = useState<{
    input: PendingSession['input'];
    snapshot?: ChainSnapshot;
    roles?: ReadonlyMap<string, string>;
    busy: boolean;
    error?: string;
  }>();
  const current = useRef<PendingSession | null>(null);
  const input = useMemo(
    () => (enabled && request ? { ...request, target } : undefined),
    [enabled, request, target],
  );

  // A new session or playback position supersedes a manually focused chain step.
  const focusScope = useMemo(
    () => ({ input, activeFlowStep }),
    [input, activeFlowStep],
  );
  const [focus, setFocus] = useState<{
    ref: string;
    scope: typeof focusScope;
  }>();
  const focusedStep = focus?.scope === focusScope ? focus.ref : null;

  useEffect(() => {
    if (!input) return;
    const session: PendingSession = {
      id: crypto.randomUUID(),
      input,
      active: true,
      busy: true,
      roles: new Map(),
    };
    current.current = session;
    void api.startSession({ ...input, id: session.id }).then(
      (snapshot) => {
        if (!session.active) return;
        session.snapshot = snapshot;
        session.busy = false;
        setView({ input, snapshot, busy: false });
      },
      (error: unknown) => {
        if (session.active)
          setView({ input, busy: false, error: message(error) });
      },
    );
    return () => {
      session.active = false;
      current.current = null;
      void api.stopSession(session.id).catch(() => undefined);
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
      setFocus({ ref, scope: focusScope });
      focusEntity(entityId, ref);
    },
    [focusEntity, focusScope],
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
  const overlay = useMemo(
    () => snapshot && projectLiveChainOverlay(graph, network, snapshot),
    [graph, network, snapshot],
  );
  const stepOf = useCallback(
    (entityId: string, preferredRef?: string) => {
      const steps = snapshot?.steps.filter(
        (step) => step.entityId === entityId,
      );
      return (
        steps?.find((step) => step.ref === focusedStep) ??
        steps?.find((step) => step.ref === preferredRef) ??
        steps?.find((step) => step.url && !step.receipt?.passed) ??
        steps?.[0]
      );
    },
    [focusedStep, snapshot],
  );
  const value = useMemo(
    () => ({
      enabled,
      busy,
      error,
      target,
      setTarget,
      snapshot,
      overlay,
      focusedStep,
      focusStep,
      stepOf,
      invoke,
      runTo,
      reset,
      roleOf,
      setRole,
    }),
    [
      enabled,
      busy,
      error,
      target,
      snapshot,
      overlay,
      focusedStep,
      focusStep,
      stepOf,
      invoke,
      runTo,
      reset,
      roleOf,
      setRole,
    ],
  );
  return (
    <LiveChainContext.Provider value={value}>
      {children}
    </LiveChainContext.Provider>
  );
}

export const useLiveChain = () => useContext(LiveChainContext);

export const chainRunLabel = (step: ChainStep) =>
  !step.url ? '▶ 运行至此' : step.receipt ? '↻ 重跑' : '▶ 运行';
