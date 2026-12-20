import { useCallback, useEffect, useRef, useState } from 'react';

import type { SensorReport } from '@evidence/model-core';

export interface SensorsState {
  report: SensorReport | null;
  loading: boolean;
  error: string | null;
}

export interface SensorsController extends SensorsState {
  /** Explicit diagnostics for the current canvas, not a disk export. */
  refresh: () => Promise<void>;
}

/**
 * Reads the sensor verdict the main process publishes.
 *
 * Automatic checks come from the disk artifact pipeline; this hook only
 * consumes explicit canvas or agent checks.
 */
export const useSensorsState = (rootPath: string): SensorsController => {
  const [state, setState] = useState<SensorsState>({
    report: null,
    loading: false,
    error: null,
  });

  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const ticket = ++generation.current;
    setState({ report: null, loading: true, error: null });

    try {
      const report = await window.evidenceAPI.agent.triggerSensors({
        rootPath,
      });

      if (ticket === generation.current)
        setState({ report, loading: false, error: null });
    } catch (error) {
      if (ticket !== generation.current) return;
      setState({
        report: null,
        loading: false,
        error: error instanceof Error ? error.message : '无法运行检查器。',
      });
    }
  }, [rootPath]);

  useEffect(() => {
    let active = true;
    let seen = false;

    const unsubscribe = window.evidenceAPI.agent.onReport((payload) => {
      if (active && payload.rootPath === rootPath) {
        seen = true;
        setState((current) => {
          if (current.loading) return current;
          const previous = current.report?.documentRevision;
          const incoming = payload.report.documentRevision;
          if (
            previous !== undefined &&
            (incoming === undefined || incoming < previous)
          )
            return current;
          return { report: payload.report, loading: false, error: null };
        });
      }
    });

    void window.evidenceAPI.agent
      .latestReport({ rootPath })
      .then((report) => {
        if (active && !seen && report !== null)
          setState((current) =>
            current.loading || current.report || current.error
              ? current
              : { report, loading: false, error: null },
          );
      })
      .catch(() => undefined);

    return () => {
      active = false;
      generation.current++;
      unsubscribe();
    };
  }, [rootPath]);

  return { ...state, refresh };
};
