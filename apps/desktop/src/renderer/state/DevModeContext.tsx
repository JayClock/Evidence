import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

const storageKey = 'evidence.workspace.devMode';
interface DevModeState {
  devMode: boolean;
  setDevMode: (enabled: boolean) => void;
  toggleDevMode: () => void;
  dialogHeader: HTMLSpanElement | undefined;
  registerDialogHeader: React.RefCallback<HTMLSpanElement>;
}
const DevModeContext = createContext<DevModeState | null>(null);
export function DevModeProvider({ children }: PropsWithChildren) {
  const [devMode, setCurrentMode] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });
  const setDevMode = useCallback((enabled: boolean) => {
    setCurrentMode(enabled);
    try {
      localStorage.setItem(storageKey, String(enabled));
    } catch {
      /* Storage is optional. */
    }
  }, []);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null)
        setCurrentMode(event.newValue === 'true');
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const toggleDevMode = useCallback(
    () => setDevMode(!devMode),
    [devMode, setDevMode],
  );
  // The active modal owns focus. Move the single switch into its header until it closes.
  const [headers, setHeaders] = useState<readonly HTMLSpanElement[]>([]);
  const registerDialogHeader = useCallback((host: HTMLSpanElement | null) => {
    if (!host) return;
    setHeaders((current) => [...current, host]);
    return () =>
      setHeaders((current) => current.filter((item) => item !== host));
  }, []);
  const dialogHeader = headers.at(-1);
  const value = useMemo(
    () => ({
      devMode,
      setDevMode,
      toggleDevMode,
      dialogHeader,
      registerDialogHeader,
    }),
    [devMode, setDevMode, toggleDevMode, dialogHeader, registerDialogHeader],
  );
  return (
    <DevModeContext.Provider value={value}>{children}</DevModeContext.Provider>
  );
}
export function useDevMode() {
  const value = useContext(DevModeContext);
  if (!value) throw new Error('DevModeProvider is required');
  return value;
}

export function DevModeDialogSlot() {
  const { registerDialogHeader } = useDevMode();
  return <span ref={registerDialogHeader} className="inline-flex shrink-0" />;
}
