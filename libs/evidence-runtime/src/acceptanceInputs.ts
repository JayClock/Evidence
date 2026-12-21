import { readdirSync } from 'node:fs';
import path from 'node:path';
import {
  bundleOpenApiContract,
  readOpenApiContractFiles,
  type DeliveryContract,
  type DeliveryFile,
} from '@evidence/api';
import { parseSuite, suiteManifest } from '@evidence/acceptance';
import {
  createWorkspaceRevisionGuard,
  projectDeliverables,
  resolveEffectiveWorkspaceConfig,
} from '@evidence/delivery-pipeline';
import {
  checkWorkspacePath,
  entryAt,
  openWorkspace,
  parseWorkspaceConfig,
  readAcceptanceManifestText,
  readWorkspaceFile,
} from '@evidence/model-io';
import { compactCanonicalJson, digestBytes } from '@evidence/schema';
import type { AcceptanceInputCode } from '@evidence/protocol';
import type { StubContract } from '@evidence/acceptance/runner';
import type { AcceptanceSnapshot } from '@evidence/acceptance-compiler';
import { deliverySource } from './delivery.js';

export interface AcceptanceBinding {
  sourceDigest: string;
  session?: Omit<Extract<AcceptanceSnapshot, { kind: 'live' }>, 'kind'>;
  isCurrent(): boolean;
  publication?: {
    read<T>(collect: (generation: number) => Promise<T>): Promise<T>;
  };
}

const messages = {
  ACCEPTANCE_INPUT_STALE:
    'Delivery does not match the model. Review changes, run evidence export and retry.',
  ACCEPTANCE_INPUT_CHANGED:
    'Inputs changed while preparing acceptance. Wait for delivery to finish and retry.',
  ACCEPTANCE_INPUT_MISSING: 'Required acceptance execution input is missing.',
  ACCEPTANCE_INPUT_INVALID:
    'Cannot validate acceptance inputs. Check the model, settings and local contract references.',
} satisfies Record<AcceptanceInputCode, string>;
export class AcceptanceInputError extends Error {
  constructor(
    readonly code: AcceptanceInputCode,
    detail?: string,
  ) {
    super(code + ': ' + (detail ?? messages[code]));
  }
}
function changed(): never {
  throw new AcceptanceInputError('ACCEPTANCE_INPUT_CHANGED');
}
function stale(): never {
  throw new AcceptanceInputError('ACCEPTANCE_INPUT_STALE');
}

export function inputDigest(value: unknown) {
  return digestBytes(compactCanonicalJson(value));
}
type Workspace = ReturnType<typeof openWorkspace>;

/** Capture only reachable contract files, retaining absence separately from an empty directory. */
function releaseFiles(workspace: Workspace) {
  const { release, root } = workspace;
  checkWorkspacePath(root, release, 'directory');
  if (!entryAt(release)) return undefined;
  const entry = path.join(release, 'openapi.json');
  if (!entryAt(entry)) {
    if (readdirSync(release).length) stale();
    return [];
  }
  return readOpenApiContractFiles(entry, (file) =>
    checkWorkspacePath(root, file, 'file'),
  );
}
function canonicalFiles(files: readonly DeliveryFile[]) {
  return Object.fromEntries(
    files.map((file) => [file.path, JSON.parse(file.content)]),
  );
}
function artifacts(workspace: Workspace, current: boolean) {
  const configBytes = readWorkspaceFile(workspace.root, workspace.config);
  const files = releaseFiles(workspace);
  let manifest: string | undefined;
  if (current) {
    const file = path.join(workspace.acceptance, suiteManifest);
    checkWorkspacePath(workspace.root, file, 'file');
    if (!entryAt(file)) stale();
    manifest = readAcceptanceManifestText(workspace.acceptance, suiteManifest);
  }
  return {
    configBytes,
    files,
    manifest,
    stamp: inputDigest([
      configBytes && digestBytes(configBytes),
      manifest && digestBytes(manifest),
      files?.map((f) => [f.path, digestBytes(f.content)]),
    ]),
  };
}

async function sample(root: string, current: boolean) {
  const { workspace, document, sourceDigest } = await deliverySource(root);
  const { files, manifest, configBytes, stamp } = artifacts(workspace, current);
  const config = configBytes
    ? parseWorkspaceConfig(JSON.parse(configBytes.toString('utf8')))
    : {};
  const effectiveConfig = resolveEffectiveWorkspaceConfig(config);
  const guard = createWorkspaceRevisionGuard(workspace, {
    sourceDigest,
    inputs: { config, effectiveConfig },
  });
  return {
    workspace,
    document,
    sourceDigest,
    files,
    manifest,
    effectiveConfig,
    configuredTarget: config.acceptance?.targetHost,
    async verify() {
      if (!(await guard()) || artifacts(workspace, current).stamp !== stamp)
        changed();
    },
  };
}
type Sample = Awaited<ReturnType<typeof sample>>;

function parsePublishedSuite(manifest: string) {
  try {
    return parseSuite(manifest);
  } catch {
    throw new AcceptanceInputError(
      'ACCEPTANCE_INPUT_INVALID',
      `Invalid acceptance manifest ${suiteManifest}. Run evidence export --tests to regenerate the indexed manifest and retry.`,
    );
  }
}

/** Compare the expanded disk suite, then execute the full compiled plan. */
async function compile(
  source: Sample,
  baseline: boolean,
  session?: AcceptanceBinding['session'],
) {
  const { document, files, effectiveConfig, sourceDigest } = source;
  const published = files?.length ? bundleOpenApiContract(files) : undefined;
  const contractDigest = published
    ? inputDigest(canonicalFiles(files!))
    : undefined;
  const publishedSuite = baseline
    ? undefined
    : parsePublishedSuite(source.manifest!);
  const publishedSuiteDigest = publishedSuite && inputDigest(publishedSuite);
  const artifactDigest =
    publishedSuiteDigest || contractDigest
      ? `sha256:${inputDigest({ suite: publishedSuiteDigest, contract: contractDigest })}`
      : undefined;
  const acceptanceSource: AcceptanceSnapshot = session
    ? { kind: 'live', ...session }
    : artifactDigest
      ? { kind: 'published', artifactDigest }
      : { kind: 'workspace' };
  const { compiledAcceptance, delivery, split, operationBindings } =
    await projectDeliverables(document, {
      effectiveConfig,
      openapi: !!published,
      tests: true,
      published: published as unknown as DeliveryContract | undefined,
      acceptanceSource,
    });
  if (published && contractDigest !== inputDigest(canonicalFiles(split.files)))
    stale();
  if (!compiledAcceptance || !operationBindings)
    throw new AcceptanceInputError('ACCEPTANCE_INPUT_INVALID');
  if (
    published &&
    operationBindings.data.operations.some(
      ({ path }) => !split.pathFileByPath.has(path),
    )
  )
    stale();
  const suiteDigest = inputDigest(compiledAcceptance.suite);
  if (
    publishedSuiteDigest !== undefined &&
    suiteDigest !== publishedSuiteDigest
  )
    stale();
  const identity = {
    sourceDigest,
    configDigest: inputDigest(effectiveConfig),
    suiteDigest,
    ...(contractDigest
      ? { contractMode: 'published' as const, contractDigest }
      : { contractMode: 'manifest' as const }),
  };
  // Deprecated operations remain in the published contract, never in the local stub.
  const stubSource: Omit<StubContract, 'contextIds'> | undefined = published
    ? {
        model: document,
        document: delivery.openapi,
        routes: delivery.routes,
        hypermedia: delivery.hypermedia,
        affordances: delivery.affordances,
        ownershipRejectionStatus:
          effectiveConfig.acceptance.ownership.rejectionStatus,
      }
    : undefined;
  return {
    identity,
    compiled: compiledAcceptance,
    openApi: published,
    stubSource,
  };
}

/** Hold the publication lock only during sampling and revalidation, never during compilation or HTTP. */
export async function acceptanceInputs(
  root: string,
  baselineRoot?: string,
  binding?: AcceptanceBinding,
  signal?: AbortSignal,
) {
  const read = <T>(collect: (generation: number) => Promise<T>) =>
    binding?.publication ? binding.publication.read(collect) : collect(0);
  const active = () => {
    signal?.throwIfAborted();
    if (binding && !binding.isCurrent()) changed();
  };
  try {
    const { source, base, generation } = await read(async (generation) => {
      active();
      const source = await sample(root, true);
      if (binding && binding.sourceDigest !== source.sourceDigest) changed();
      let baseRoot: string | undefined;
      if (baselineRoot) {
        try {
          baseRoot = openWorkspace(baselineRoot).root;
        } catch (error) {
          if (
            (error as NodeJS.ErrnoException).code === 'ENOENT' ||
            (error instanceof Error &&
              error.message.startsWith('WORKSPACE_NOT_INITIALIZED:'))
          )
            throw new AcceptanceInputError(
              'ACCEPTANCE_INPUT_MISSING',
              'The required baseline workspace has no model.',
            );
          throw error;
        }
      }
      const base = baseRoot
        ? baseRoot === source.workspace.root
          ? source
          : await sample(baseRoot, false)
        : undefined;
      active();
      return { source, base, generation };
    });
    const current = await compile(source, false, binding?.session);
    active();
    const baseline = base && (await compile(base, true));
    return {
      workspace: source.workspace,
      acceptance: source.effectiveConfig.acceptance,
      configuredTarget: source.configuredTarget,
      current,
      baseline,
      async verify() {
        try {
          await read(async (latest) => {
            active();
            if (latest !== generation) changed();
            if (base && base !== source) await base.verify();
            await source.verify();
            active();
          });
          active();
        } catch (error) {
          signal?.throwIfAborted();
          if (error instanceof AcceptanceInputError) throw error;
          changed();
        }
      },
    };
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof AcceptanceInputError) throw error;
    if (error instanceof Error && error.message.startsWith('SOURCE_CHANGED'))
      changed();
    if (
      error instanceof Error &&
      error.message.startsWith('API_CONTRACT_STORY_REMOVED:')
    )
      throw new AcceptanceInputError(
        'ACCEPTANCE_INPUT_STALE',
        'API_CONTRACT_STORY_REMOVED: review with evidence diff --review-removals, then export explicitly.',
      );
    throw new AcceptanceInputError('ACCEPTANCE_INPUT_INVALID');
  }
}
