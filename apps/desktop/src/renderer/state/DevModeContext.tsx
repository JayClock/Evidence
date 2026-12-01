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
  const value = useMemo(
    () => ({ devMode, setDevMode, toggleDevMode }),
    [devMode, setDevMode, toggleDevMode],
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
