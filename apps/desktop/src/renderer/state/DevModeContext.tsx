import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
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
  const [devMode, setDevMode] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });
  useLayoutEffect(() => {
    try {
      localStorage.setItem(storageKey, String(devMode));
    } catch {
      /* Keep the preference in memory when storage is unavailable. */
    }
  }, [devMode]);
  const toggleDevMode = useCallback(
    () => setDevMode((current) => !current),
    [],
  );
  const value = useMemo(
    () => ({ devMode, setDevMode, toggleDevMode }),
    [devMode, toggleDevMode],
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
