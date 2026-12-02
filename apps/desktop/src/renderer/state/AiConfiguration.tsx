import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  AiConfigStatus,
  AiSettingsTab,
} from '@evidence-poc/desktop-contracts/aiConfig';
import { ModelSettingsModal } from '../components/settings/ModelSettingsModal';

const AiConfigurationContext = createContext<{
  status: AiConfigStatus | null;
  aiConfigured: boolean;
  builtinConfigured: boolean;
  openBuiltinSettings: () => void;
  openExternalSettings: () => void;
  selectAgent: (agentId: string) => Promise<void>;
  openSettings: () => void;
} | null>(null);

/** Only the app shell knows IPC; features receive boolean/callback ports. */
export const useAiConfiguration = () => useContext(AiConfigurationContext);
export const AiConfigurationProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [status, setStatus] = useState<AiConfigStatus | null>(null);
  const [tab, setTab] = useState<AiSettingsTab | null>(null);
  const openBuiltinSettings = useCallback(() => setTab('builtin'), []);
  const openExternalSettings = useCallback(() => setTab('external'), []);
  const active = status?.agents.find(({ id }) => id === status.activeAgentId);
  const initialTab = active?.kind === 'external' ? 'external' : 'builtin';
  const openSettings = useCallback(() => setTab(initialTab), [initialTab]);
  const selectAgent = useCallback(async (agentId: string) => {
    setStatus(await window.evidenceAPI.aiConfig.selectAgent({ agentId }));
  }, []);
  useEffect(() => {
    let active = true;
    let changed = false;
    const api = window.evidenceAPI.aiConfig;
    const unsubscribe = api.onChanged((next) => {
      changed = true;
      if (active) setStatus(next);
    });
    void api
      .getStatus()
      .then((next) => {
        if (active && !changed) setStatus(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault();
        openSettings();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [openSettings]);
  return (
    <AiConfigurationContext.Provider
      value={{
        status,
        aiConfigured: status?.isConfigured === true,
        builtinConfigured: status?.builtinConfigured === true,
        openBuiltinSettings,
        openExternalSettings,
        selectAgent,
        openSettings,
      }}
    >
      {children}
      {tab ? (
        <ModelSettingsModal
          key={tab}
          initialTab={tab}
          api={window.evidenceAPI.aiConfig}
          status={status}
          onStatus={setStatus}
          onClose={() => setTab(null)}
        />
      ) : null}
    </AiConfigurationContext.Provider>
  );
};
