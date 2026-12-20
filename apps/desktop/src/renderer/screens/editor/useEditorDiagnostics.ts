import { useMemo, useState } from 'react';
import { createDiagnosticIndex } from '@evidence/model-core';
import { useSensorsState } from '../../state/useSensorsState';
import { useArtifactStatus } from '../../state/useArtifactStatus';
import type { EditorSessionState } from '../../state/useEditorSession';

export const useEditorDiagnostics = (
  state: EditorSessionState,
  liveRevision: number,
  settingsRevision: number,
) => {
  const { project } = state;
  const pendingPersistence = state.persistence.kind !== 'persisted';
  const manualSensors = useSensorsState(project.rootPath);
  const [checkedSettings, setCheckedSettings] = useState(settingsRevision);
  const refresh = () => {
    setCheckedSettings(settingsRevision);
    return manualSensors.refresh();
  };
  const artifacts = useArtifactStatus(
    state.persistenceId,
    state.persistenceRevision,
    !pendingPersistence,
  );
  const syncStatus = artifacts?.delivery ?? null;
  const persistedSensors = artifacts?.sensors;
  const report =
    manualSensors.report?.documentRevision === liveRevision
      ? manualSensors.report
      : persistedSensors?.kind === 'checked' &&
          state.persistenceRevision === liveRevision
        ? persistedSensors.report
        : null;
  const sensors = {
    report,
    refresh,
    loading: manualSensors.loading || persistedSensors?.kind === 'running',
    error:
      manualSensors.error ??
      (persistedSensors?.kind === 'failed' ? persistedSensors.error : null),
  };
  // Findings must describe the exact live revision, including undo/redo.
  const diagnosticsStale =
    report === null ||
    checkedSettings !== settingsRevision ||
    sensors.loading ||
    sensors.error !== null;
  const diagnostics = useMemo(
    () =>
      createDiagnosticIndex(
        diagnosticsStale ? null : sensors.report,
        state.document,
      ),
    [diagnosticsStale, sensors.report, state.document],
  );
  return { sensors, diagnostics, diagnosticsStale, syncStatus, artifacts };
};
