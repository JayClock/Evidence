import { useEffect, useRef, useState } from 'react';
import type { AgentSessionState } from '@evidence/desktop-contracts/agentIpc';

export function useAgentSession(rootPath: string, running: boolean) {
  const api = window.evidenceAPI.agent;
  const [sessionState, setSessionState] = useState<AgentSessionState | null>(
    null,
  );
  const [reconnecting, setReconnecting] = useState(false);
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

  const reconnectSession = async () => {
    if (running || mutation.current) return;
    mutation.current = true;
    setReconnecting(true);
    const seen = pushes.current;
    try {
      const state = await api.warmSession({ rootPath });
      // A state push during this request may be newer than its return value.
      if (pushes.current === seen && state.rootPath === rootPath)
        setSessionState(state);
    } catch {
      if (pushes.current === seen)
        setSessionState({
          rootPath,
          phase: 'error',
          error: '无法重新连接 Pi 会话。',
        });
    } finally {
      mutation.current = false;
      setReconnecting(false);
    }
  };

  return {
    sessionState: sessionState?.rootPath === rootPath ? sessionState : null,
    reconnecting,
    reconnectSession,
  };
}
