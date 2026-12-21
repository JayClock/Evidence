import { equalJsonData } from '@evidence/schema';
import {
  reverseImplementationClosure,
  type ImplementationContext,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler';
import type { ClientBinding } from './clientBinding.js';
import {
  serviceDigest,
  assignmentIndex,
  implementationVerificationDigest,
  type ImplementationManifest,
} from './implementationManifest.js';

interface ImpactEntry {
  sliceKey: string;
  dependsOn: readonly string[];
  semanticDigest: string;
  serviceDigest: string;
  taskIds: string[];
  serviceTaskId: string;
  clientObligationIds: string[];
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
  clientObligationIds: string[];
  bindingComparison:
    | { status: 'not-compared' }
    | { status: 'compared'; changedObligationIds: string[] };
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
      serviceDigest: serviceDigest(slice),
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
  bindings?: { before: ClientBinding; after: ClientBinding },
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
  const clientObligationIds = new Set<string>();
  for (const key of affected) {
    const a = oldEntries.get(key),
      b = newEntries.get(key);
    const observationOnly =
      a &&
      b &&
      a.serviceDigest === b.serviceDigest &&
      a.semanticDigest !== b.semanticDigest;
    for (const entry of [a, b])
      if (entry) {
        for (const id of entry.taskIds)
          if (!observationOnly || id !== entry.serviceTaskId)
            affectedTaskIds.add(id);
        for (const id of entry.clientObligationIds) clientObligationIds.add(id);
      }
  }
  const bindingComparison = bindings
    ? compareBindings(bindings.before, bindings.after)
    : { status: 'not-compared' as const };
  if (bindingComparison.status === 'compared')
    for (const id of bindingComparison.changedObligationIds)
      clientObligationIds.add(id);
  return {
    status: 'comparable',
    affectedTaskIds: [...affectedTaskIds].sort(),
    clientObligationIds: [...clientObligationIds].sort(),
    bindingComparison,
    direct,
    dependents,
    verificationChanged,
    byteChanged,
    assetBytesChanged,
    regressionCandidates: [...regression].sort(),
  };
}

function compareBindings(before: ClientBinding, after: ClientBinding) {
  function byObligation({ data }: ClientBinding) {
    const entries = new Map<string, unknown>();
    const { platform, identity, ready, build } = data;
    for (const binding of data.bindings) {
      const entry = { binding, platform, identity, ready, build };
      for (const id of binding.clientObligationIds) {
        if (entries.has(id)) throw new Error(`CLIENT_BINDING_DUPLICATE: ${id}`);
        entries.set(id, entry);
      }
    }
    return entries;
  }
  const a = byObligation(before),
    b = byObligation(after);
  return {
    status: 'compared' as const,
    changedObligationIds: [...new Set([...a.keys(), ...b.keys()])]
      .filter((id) => !equalJsonData(a.get(id), b.get(id)))
      .sort(),
  };
}
