import { equalJsonData } from '@evidence/schema';
import {
  reverseImplementationClosure,
  type ImplementationContext,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler/implementation';
import {
  assignmentIndex,
  implementationVerificationDigest,
  type ImplementationManifest,
} from './implementationManifest.js';

interface ImpactEntry {
  sliceKey: string;
  dependsOn: readonly string[];
  semanticDigest: string;
  taskIds: string[];
  verificationDigest?: string;
  byteDigest?: string;
  toolDigests?: Record<string, string>;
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
  affectedTaskIds: string[];
}

type Snapshot = ImplementationManifest | ImplementationContext;
export type ImplementationImpactResult =
  | ImplementationImpact
  | { status: 'unknown'; reason: string };

function entries(snapshot: Snapshot): readonly ImpactEntry[] {
  if ('kind' in snapshot) return snapshot.data.slices;
  const assignments = assignmentIndex(snapshot);
  return snapshot.slices.map((slice: ImplementationSlice) => {
    const { data, source } = slice;
    return {
      ...assignments(data.sliceKey),
      verificationDigest: implementationVerificationDigest(slice),
      sliceKey: data.sliceKey,
      dependsOn: data.dependsOn,
      semanticDigest: source.contentDigest,
    };
  });
}

function usesCurrentSliceContract(snapshot: Snapshot): boolean {
  if ('kind' in snapshot)
    return (
      snapshot.kind === 'ImplementationManifest' &&
      !('schemaVersion' in snapshot) &&
      !('sliceVersion' in snapshot.data) &&
      !('batches' in snapshot.data) &&
      snapshot.data.slices.every((s) => Array.isArray(s.taskIds))
    );
  return (
    !('sliceVersion' in snapshot) &&
    !!snapshot.implementationPlan &&
    snapshot.slices.every((slice) => !('schemaVersion' in slice))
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
        'A comparable baseline for the same model and current contract is required.',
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
        (previous.verificationDigest !== current.verificationDigest ||
          (previous.toolDigests &&
            current.toolDigests &&
            !equalJsonData(previous.toolDigests, current.toolDigests)))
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
        ...Object.values(data.products).flatMap(({ base, files }) =>
          Object.entries(files).map(
            ([file, digest]) => [`${base}/${file}`, digest] as const,
          ),
        ),
        ...Object.values(data.shared).map(
          ({ file, byteDigest }) =>
            [`implementation/${file}`, byteDigest] as const,
        ),
        ...data.slices.map(
          ({ file, byteDigest }) =>
            [`implementation/${file}`, byteDigest] as const,
        ),
        ...(data.openApiBase === 'release-root'
          ? [[`release/${data.openApi.file}`, data.openApi.byteDigest] as const]
          : []),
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
    for (const key of reverseImplementationClosure(graph.values(), roots))
      affected.add(key);
  }
  const changed = new Set(roots);
  const dependents = [...affected].filter((key) => !changed.has(key)).sort();
  const regression = new Set(
    [...affected, ...verificationChanged].filter((key) => newEntries.has(key)),
  );
  for (const key of regression)
    for (const prerequisite of newEntries.get(key)!.dependsOn)
      regression.add(prerequisite);
  const affectedTaskIds = new Set<string>();
  for (const graph of [oldEntries, newEntries]) {
    for (const key of affected) {
      const entry = graph.get(key);
      if (entry) for (const id of entry.taskIds) affectedTaskIds.add(id);
    }
  }
  return {
    status: 'comparable',
    affectedTaskIds: [...affectedTaskIds].sort(),
    direct,
    dependents,
    verificationChanged,
    byteChanged,
    assetBytesChanged,
    regressionCandidates: [...regression].sort(),
  };
}
