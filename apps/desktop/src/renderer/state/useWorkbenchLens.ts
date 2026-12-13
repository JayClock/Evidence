import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvidenceSettingsApi } from '@evidence/desktop-contracts/settings';
import { loadAppPreferences } from './appPreferences';

export type WorkbenchLens = 'business' | 'engineering';

export const useWorkbenchLens = (preferences: EvidenceSettingsApi) => {
  const [lens, setLens] = useState<WorkbenchLens>('business');
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const lensChosen = useRef(false);

  useEffect(() => {
    let active = true;
    void loadAppPreferences(preferences)
      .then((result) => {
        if (active && !lensChosen.current && result.success)
          setLens(result.data.preferences.canvasLens);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [preferences]);

  const setCanvasLens = useCallback((value: WorkbenchLens) => {
    lensChosen.current = true;
    setLens(value);
  }, []);
  const toggleCanvasLens = useCallback(() => {
    lensChosen.current = true;
    setLens((current) => (current === 'business' ? 'engineering' : 'business'));
  }, []);
  const showReview = useCallback(
    () => setCanvasLens('business'),
    [setCanvasLens],
  );
  const showEngineering = useCallback(
    () => setCanvasLens('engineering'),
    [setCanvasLens],
  );
  const showDelivery = useCallback(() => setDeliveryOpen(true), []);
  const closeDelivery = useCallback(() => setDeliveryOpen(false), []);
  const toggleDelivery = useCallback(
    () => setDeliveryOpen((open) => !open),
    [],
  );

  return {
    canvasLens: lens,
    setCanvasLens,
    toggleCanvasLens,
    showReview,
    showEngineering,
    deliveryOpen,
    setDeliveryOpen,
    showDelivery,
    closeDelivery,
    toggleDelivery,
  };
};
