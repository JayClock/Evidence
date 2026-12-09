import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AgentSessionState } from '@evidence/desktop-contracts/agentIpc';

const AgentSessionContext = createContext<{
  sessionState: AgentSessionState | null;
  busy: boolean;
  pending: boolean;
  setConfigOption: (configId: string, value: string | boolean) => Promise<void>;
  reconnectSession: () => Promise<void>;
} | null>(null);

export const useAgentSession = () => useContext(AgentSessionContext);

export function AgentSessionProvider({
  rootPath,
  running,
  children,
}: {
  rootPath: string;
  running: boolean;
  children: ReactNode;
}) {
  const api = window.evidenceAPI.agent;
  const [sessionState, setSessionState] = useState<AgentSessionState | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const mutation = useRef(false);
  const pushes = useRef(0);

  useEffect(() => {
    let active = true;
    const seen = pushes.current;
    const unsubscribe = api.onSessionStateChanged((state) => {
      if (!active || state.rootPath !== rootPath) return;
      ++pushes.current;
      setSessionState(state);
    });
    void api
      .getSessionState({ rootPath })
      .then((state) => {
        if (active && pushes.current === seen && state.rootPath === rootPath)
          setSessionState(state);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [api, rootPath]);

  const run = async (request: () => Promise<AgentSessionState>) => {
    if (running || mutation.current) return;
    mutation.current = true;
    setPending(true);
    const seen = pushes.current;
    try {
      const state = await request();
      // A state push during this request may be newer than its return value.
      if (pushes.current === seen && state.rootPath === rootPath)
        setSessionState(state);
    } finally {
      mutation.current = false;
      setPending(false);
    }
  };

  return (
    <AgentSessionContext.Provider
      value={{
        sessionState: sessionState?.rootPath === rootPath ? sessionState : null,
        busy: running || pending,
        pending,
        setConfigOption: (configId, value) =>
          run(async () => {
            const result = await api.setConfigOption({
              rootPath,
              configId,
              value,
            });
            if (!result.success) throw new Error(result.error);
            return result.state;
          }),
        reconnectSession: () => run(() => api.warmSession({ rootPath })),
      }}
    >
      {children}
    </AgentSessionContext.Provider>
  );
}
