import type {
  CanvasLens,
  EvidenceSettingsApi,
} from '@evidence-poc/desktop-contracts/settings';

const legacyKey = 'evidence.canvas.lens';
const legacyCanvasLens = (): CanvasLens | undefined => {
  try {
    const value = localStorage.getItem(legacyKey);
    if (value === 'engineering' || value === 'business') return value;
  } catch {
    // The preferences file still works when renderer storage is unavailable.
  }
  return undefined;
};

export async function loadAppPreferences(api: EvidenceSettingsApi) {
  const legacy = legacyCanvasLens();
  const result = await api.getAppPreferences(legacy);
  if (result.success && legacy !== undefined) {
    try {
      localStorage.removeItem(legacyKey);
    } catch {
      // Main only migrates a value when preferences have no canvas lens yet.
    }
  }
  return result;
}
