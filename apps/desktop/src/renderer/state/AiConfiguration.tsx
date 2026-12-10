import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { AiConfigStatus } from '@evidence/desktop-contracts/aiConfig';
import {
  SettingsModal,
  type SettingsTab,
} from '../components/settings/SettingsModal';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';

type SettingsWorkspace = Pick<EvidenceProjectSummary, 'rootPath' | 'name'>;

const AiConfigurationContext = createContext<{
  status: AiConfigStatus | null;
  aiConfigured: boolean;
  builtinConfigured: boolean;
  openBuiltinSettings: () => void;
  openExternalSettings: () => void;
  selectAgent: (agentId: string) => Promise<void>;
  openSettings: () => void;
  openUnifiedSettings: () => void;
  setWorkspace: (workspace: SettingsWorkspace | null) => void;
  settingsRevision: number;
} | null>(null);

/** Only the app shell knows IPC; features receive boolean/callback ports. */
export const useAiConfiguration = () => useContext(AiConfigurationContext);
export const AiConfigurationProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [status, setStatus] = useState<AiConfigStatus | null>(null);
  const [tab, setTab] = useState<SettingsTab | null>(null);
  const [workspace, setWorkspace] = useState<SettingsWorkspace | null>(null);
  const [settingsRevision, setSettingsRevision] = useState(0);
  const openBuiltinSettings = useCallback(() => setTab('builtin'), []);
  const openExternalSettings = useCallback(() => setTab('external'), []);
  const active = status?.agents.find(({ id }) => id === status.activeAgentId);
  const initialTab = active?.kind === 'external' ? 'external' : 'builtin';
  const openSettings = useCallback(() => setTab(initialTab), [initialTab]);
  const openUnifiedSettings = useCallback(() => {
    setTab((current) => current ?? (workspace ? 'delivery' : 'builtin'));
  }, [workspace]);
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
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key === ',' &&
        !event.altKey &&
        !event.shiftKey &&
        !event.repeat &&
        !event.isComposing &&
        !event.defaultPrevented &&
        !document.querySelector('[role="dialog"]')
      ) {
        event.preventDefault();
        openUnifiedSettings();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [openUnifiedSettings]);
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
        openUnifiedSettings,
        setWorkspace,
        settingsRevision,
      }}
    >
      {children}
      {tab ? (
        <SettingsModal
          key={`${workspace?.rootPath ?? 'dashboard'}-${tab}`}
          settings={window.evidenceAPI.settings}
          shortcut={
            window.evidenceAPI.system.platform === 'darwin' ? '⌘,' : 'Ctrl+,'
          }
          workspace={workspace}
          onWorkspaceSaved={() => setSettingsRevision((current) => current + 1)}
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
