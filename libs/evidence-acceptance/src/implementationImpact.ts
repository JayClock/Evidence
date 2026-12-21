import {
  implementationSliceSchema,
  type ImplementationContext,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler';
import {
  implementationManifestVersion,
  type ImplementationManifest,
} from './implementationManifest.js';

interface ImpactEntry {
  sliceKey: string;
  dependsOn: readonly string[];
  semanticDigest: string;
  verificationDigest?: string;
  byteDigest?: string;
}

export interface ImplementationImpact {
  status: 'comparable';
  direct: {
    sliceKey: string;
    reason: 'added' | 'removed' | 'semantic-change';
  }[];
  dependents: string[];
  verificationChanged: string[];
  byteChanged: string[];
  assetBytesChanged: string[];
  regressionCandidates: string[];
}

type Snapshot = ImplementationManifest | ImplementationContext;
export type ImplementationImpactResult =
  | ImplementationImpact
  | { status: 'unknown'; reason: string };

function entries(snapshot: Snapshot): readonly ImpactEntry[] {
  if ('kind' in snapshot) return snapshot.data.slices;
  return snapshot.slices.map(({ data, source }: ImplementationSlice) => ({
    sliceKey: data.sliceKey,
    dependsOn: data.dependsOn,
    semanticDigest: source.contentDigest,
  }));
}

function usesCurrentSliceContract(snapshot: Snapshot): boolean {
  const version = implementationSliceSchema.shape.schemaVersion.value;
  if ('kind' in snapshot)
    return (
      snapshot.kind === 'ImplementationManifest' &&
      snapshot.schemaVersion === implementationManifestVersion &&
      snapshot.data.sliceVersion === version
    );
  return (
    snapshot.sliceVersion === version &&
    snapshot.slices.every((slice) => slice.schemaVersion === version)
  );
}

/** Live and published snapshots compare semantic facts through the same old/new dependency closure. */
export function compareImplementationImpact(
  before: Snapshot | undefined,
  after: Snapshot,
): ImplementationImpactResult {
  if (
    !before ||
    before.source.modelId !== after.source.modelId ||
    !usesCurrentSliceContract(before) ||
    !usesCurrentSliceContract(after)
  )
    return {
      status: 'unknown',
      reason:
        'A comparable baseline for the same model and contract version is required.',
    };
  const oldEntries = new Map(
    entries(before).map((entry) => [entry.sliceKey, entry]),
  );
  const newEntries = new Map(
    entries(after).map((entry) => [entry.sliceKey, entry]),
  );
  const direct: ImplementationImpact['direct'] = [];
  const verificationChanged: string[] = [];
  const byteChanged: string[] = [];
  for (const sliceKey of [
    ...new Set([...oldEntries.keys(), ...newEntries.keys()]),
  ].sort()) {
    const previous = oldEntries.get(sliceKey);
    const current = newEntries.get(sliceKey);
    if (!previous) direct.push({ sliceKey, reason: 'added' });
    else if (!current) direct.push({ sliceKey, reason: 'removed' });
    else {
      if (previous.semanticDigest !== current.semanticDigest)
        direct.push({ sliceKey, reason: 'semantic-change' });
      if (
        previous.verificationDigest &&
        current.verificationDigest &&
        previous.verificationDigest !== current.verificationDigest
      )
        verificationChanged.push(sliceKey);
      if (
        previous.byteDigest &&
        current.byteDigest &&
        previous.byteDigest !== current.byteDigest
      )
        byteChanged.push(sliceKey);
    }
  }
  const assetBytesChanged: string[] = [];
  if ('kind' in before && 'kind' in after) {
    const assets = ({ data }: ImplementationManifest) =>
      new Map([
        ...Object.entries(data.bruno.byteDigests).map(
          ([file, digest]) => [`bruno/${file}`, digest] as const,
        ),
        ...Object.values(data.shared).map(
          ({ file, byteDigest }) =>
            [`implementation/${file}`, byteDigest] as const,
        ),
        ...data.slices.map(
          ({ file, byteDigest }) =>
            [`implementation/${file}`, byteDigest] as const,
        ),
        [`release/${data.openApi.file}`, data.openApi.byteDigest] as const,
      ]);
    const previous = assets(before);
    const current = assets(after);
    for (const path of [
      ...new Set([...previous.keys(), ...current.keys()]),
    ].sort())
      if (previous.get(path) !== current.get(path))
        assetBytesChanged.push(path);
  }
  const roots = direct.map(({ sliceKey }) => sliceKey);
  const affected = new Set(roots);
  // Traverse each graph separately. Mixing edges from different revisions can invent paths.
  for (const graph of [oldEntries, newEntries]) {
    const reverse = new Map<string, string[]>();
    for (const { sliceKey, dependsOn } of graph.values()) {
      for (const key of dependsOn) {
        const targets = reverse.get(key) ?? [];
        targets.push(sliceKey);
        reverse.set(key, targets);
      }
    }
    const reached = new Set(roots);
    for (const key of reached) {
      affected.add(key);
      for (const dependent of reverse.get(key) ?? []) reached.add(dependent);
    }
  }
  const dependents = [...affected].filter((key) => !roots.includes(key)).sort();
  const regression = new Set(
    [...affected, ...verificationChanged].filter((key) => newEntries.has(key)),
  );
  for (const key of regression)
    for (const prerequisite of newEntries.get(key)!.dependsOn)
      regression.add(prerequisite);
  return {
    status: 'comparable',
    direct,
    dependents,
    verificationChanged,
    byteChanged,
    assetBytesChanged,
    regressionCandidates: [...regression].sort(),
  };
}
