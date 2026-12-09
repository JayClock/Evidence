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
  ChainExportInput,
  ChainExportResult,
  ChainSnapshot,
  ChainStartInput,
  ChainTarget,
  EvidenceChainDebugApi,
} from '@evidence/desktop-contracts/chainDebug';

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
  invoke: (commands: readonly Invocation[]) => void;
  runAll: () => void;
  reset: () => void;
  setRole: (ref: string, roleRef: string) => void;
  exportSuite: (
    input: Omit<ChainExportInput, 'id'>,
  ) => Promise<ChainExportResult>;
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
  runAll: noop,
  reset: noop,
  setRole: noop,
  exportSuite: async () => {
    throw new Error('联调会话未启动。');
  },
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
  focusEntity,
  children,
}: {
  api: EvidenceChainDebugApi;
  enabled: boolean;
  request?: Omit<ChainStartInput, 'id' | 'target'>;
  graph: DomainGraph;
  network?: ApiNetworkProjection;
  focusEntity: (entityId: string) => void;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<ChainTarget>(stub);
  const [focusedStep, setFocusedStep] = useState<string | null>(null);
  const [view, setView] = useState<{
    input: PendingSession['input'];
    snapshot?: ChainSnapshot;
    busy: boolean;
    error?: string;
  }>();
  const current = useRef<PendingSession | null>(null);
  const input = useMemo(
    () => (enabled && request ? { ...request, target } : undefined),
    [enabled, request, target],
  );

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
  const invoke = useCallback(
    (commands: readonly Invocation[]) =>
      run(async (session, update) => {
        for (const request of commands) {
          if (!session.active) break;
          const roleRef = request.caseId
            ? undefined
            : (request.roleRef ?? session.roles.get(request.stepRef));
          update(
            (
              await api.invoke({
                ...request,
                ...(roleRef && { roleRef }),
                id: session.id,
              })
            ).snapshot,
          );
        }
      }),
    [api, run],
  );
  const runAll = useCallback(
    () =>
      run(async (session, update) => {
        for (const { ref } of session.snapshot?.steps ?? []) {
          if (!session.active) return;
          const step = session.snapshot?.steps.find((item) => item.ref === ref);
          if (step?.receipt?.passed) continue;
          if (!step?.url)
            throw new Error(`${ref}：未发现可用的上游链接或表单。`);
          const roleRef = session.roles.get(ref);
          const result = await api.invoke({
            id: session.id,
            stepRef: ref,
            ...(roleRef && { roleRef }),
          });
          update(result.snapshot);
          if (!result.receipt.passed) break;
        }
      }),
    [api, run],
  );
  const reset = useCallback(
    () => run(async ({ id }, update) => update(await api.resetSession(id))),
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
  }, []);
  const exportSuite = useCallback(
    async (input: Omit<ChainExportInput, 'id'>) => {
      const session = current.current;
      if (!session?.active || !session.snapshot)
        throw new Error('联调会话未启动。');
      return api.exportSuite({ ...input, id: session.id });
    },
    [api],
  );
  const focusStep = useCallback(
    (ref: string, entityId: string) => {
      setFocusedStep(ref);
      focusEntity(entityId);
    },
    [focusEntity],
  );

  const snapshot = input && view?.input === input ? view.snapshot : undefined;
  const busy = !!input && (view?.input !== input || view.busy);
  const error = input && view?.input === input ? view.error : undefined;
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
        steps?.find((step) => step.ref === preferredRef) ??
        steps?.find((step) => step.ref === focusedStep) ??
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
      runAll,
      reset,
      setRole,
      exportSuite,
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
      runAll,
      reset,
      setRole,
      exportSuite,
    ],
  );
  return (
    <LiveChainContext.Provider value={value}>
      {children}
    </LiveChainContext.Provider>
  );
}

export const useLiveChain = () => useContext(LiveChainContext);

export const chainRunLabel = (rerun: boolean) => (rerun ? '↻ 重跑' : '▶ 运行');
