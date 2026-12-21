import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  BUILTIN_AGENT_ID,
  type AiConfigStatus,
  type SelectAgentRequest,
} from '@evidence/desktop-contracts/aiConfig';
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
  selectAgent: (request: SelectAgentRequest) => Promise<void>;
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
  const [settingsRequest, setSettingsRequest] = useState<{
    tab: SettingsTab;
    open: boolean;
  }>();
  const setTab = useCallback(
    (tab: SettingsTab) => setSettingsRequest({ tab, open: true }),
    [],
  );
  const [workspace, setWorkspace] = useState<SettingsWorkspace | null>(null);
  const [settingsRevision, setSettingsRevision] = useState(0);
  const openBuiltinSettings = useCallback(() => setTab('builtin'), [setTab]);
  const openExternalSettings = useCallback(() => setTab('external'), [setTab]);
  const initialTab =
    status && status.activeAgentId !== BUILTIN_AGENT_ID
      ? 'external'
      : 'builtin';
  const openSettings = useCallback(
    () => setTab(initialTab),
    [initialTab, setTab],
  );
  const openUnifiedSettings = useCallback(() => {
    setSettingsRequest((current) =>
      current?.open
        ? current
        : { tab: workspace ? 'delivery' : 'builtin', open: true },
    );
  }, [workspace]);
  const selectAgent = useCallback(async (request: SelectAgentRequest) => {
    setStatus(await window.evidenceAPI.aiConfig.selectAgent(request));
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
    if (workspace) return;
    const handler = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key === ',' &&
        !event.altKey &&
        !event.shiftKey &&
        !event.repeat &&
        !event.isComposing &&
        event.keyCode !== 229 &&
        !event.defaultPrevented &&
        !document.querySelector('[role="dialog"]:not([data-state="closed"])')
      ) {
        event.preventDefault();
        openUnifiedSettings();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [openUnifiedSettings, workspace]);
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
      {settingsRequest ? (
        <SettingsModal
          key={`${workspace?.rootPath ?? 'dashboard'}-${settingsRequest.tab}`}
          settings={window.evidenceAPI.settings}
          shortcut={
            window.evidenceAPI.system.platform === 'darwin' ? '⌘,' : 'Ctrl+,'
          }
          workspace={workspace}
          onWorkspaceSaved={() => setSettingsRevision((current) => current + 1)}
          initialTab={settingsRequest.tab}
          open={settingsRequest.open}
          api={window.evidenceAPI.aiConfig}
          status={status}
          onStatus={setStatus}
          onClose={() =>
            setSettingsRequest(
              (request) => request && { ...request, open: false },
            )
          }
          onExited={() =>
            setSettingsRequest((request) =>
              request?.open ? request : undefined,
            )
          }
        />
      ) : null}
    </AiConfigurationContext.Provider>
  );
};
