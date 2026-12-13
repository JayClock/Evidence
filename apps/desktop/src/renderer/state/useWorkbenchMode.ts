import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvidenceSettingsApi } from '@evidence/desktop-contracts/settings';
import { loadAppPreferences } from './appPreferences';

export type WorkbenchMode = 'review' | 'engineering' | 'delivery';
export type EngineeringSubView = 'graph' | 'ledger';

export const useWorkbenchMode = (preferences: EvidenceSettingsApi) => {
  const [workbenchMode, setMode] = useState<WorkbenchMode>('review');
  const [engineeringSubView, setSubView] =
    useState<EngineeringSubView>('graph');
  const modeChosen = useRef(false);

  useEffect(() => {
    let active = true;
    void loadAppPreferences(preferences)
      .then((result) => {
        if (active && !modeChosen.current && result.success)
          setMode(
            result.data.preferences.canvasLens === 'engineering'
              ? 'engineering'
              : 'review',
          );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [preferences]);

  const setWorkbenchMode = useCallback((mode: WorkbenchMode) => {
    modeChosen.current = true;
    setMode(mode);
  }, []);
  const setEngineeringSubView = useCallback(
    (view: EngineeringSubView) => {
      setSubView(view);
      setWorkbenchMode('engineering');
    },
    [setWorkbenchMode],
  );
  const showReview = useCallback(
    () => setWorkbenchMode('review'),
    [setWorkbenchMode],
  );
  const showEngineering = useCallback(
    () => setEngineeringSubView('graph'),
    [setEngineeringSubView],
  );
  const showDelivery = useCallback(
    () => setWorkbenchMode('delivery'),
    [setWorkbenchMode],
  );
  const ledgerActive =
    workbenchMode === 'engineering' && engineeringSubView === 'ledger';
  const toggleLedger = useCallback(
    () => setEngineeringSubView(ledgerActive ? 'graph' : 'ledger'),
    [ledgerActive, setEngineeringSubView],
  );

  return {
    workbenchMode,
    setWorkbenchMode,
    engineeringSubView,
    setEngineeringSubView,
    showReview,
    showEngineering,
    showDelivery,
    ledgerActive,
    toggleLedger,
  };
};
