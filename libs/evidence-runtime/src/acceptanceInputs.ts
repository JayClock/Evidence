import path from 'node:path';
import { readPublishedOpenApi, type DeliveryContract } from '@evidence/api';
import { withoutContractExamples } from '@evidence/api/delivery';
import { parseSuite, suiteManifest } from '@evidence/acceptance';
import {
  createWorkspaceRevisionGuard,
  projectDeliverables,
  resolveEffectiveWorkspaceConfig,
} from '@evidence/delivery-pipeline';
import {
  openWorkspace,
  parseWorkspaceConfig,
  readWorkspaceFile,
} from '@evidence/model-io';
import { compactCanonicalJson, digestBytes } from '@evidence/schema';
import type { AcceptanceInputCode } from '@evidence/protocol';
import type { StubContract } from '@evidence/acceptance/runner';
import {
  acceptancePlanDigest,
  type AcceptancePlan,
  type AcceptanceSnapshot,
} from '@evidence/acceptance-compiler';
import { deliverySource } from './delivery.js';

export interface AcceptanceBinding {
  sourceDigest: string;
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
    readonly diagnosticOnly = false,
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

function artifacts(workspace: Workspace, current: boolean) {
  const configBytes = readWorkspaceFile(workspace.root, workspace.config);
  const contract = readPublishedOpenApi(workspace.root);
  const manifest = readWorkspaceFile(
    workspace.root,
    path.join(workspace.acceptance, suiteManifest),
  )?.toString('utf8');
  if (current && manifest === undefined) stale();
  return {
    configBytes,
    contract,
    manifest,
    stamp: inputDigest([
      configBytes && digestBytes(configBytes),
      manifest && digestBytes(manifest),
      contract && digestBytes(contract.bytes),
    ]),
  };
}

async function sample(root: string, current: boolean) {
  const { workspace, document, sourceDigest } = await deliverySource(root);
  const { contract, manifest, configBytes, stamp } = artifacts(
    workspace,
    current,
  );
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
    contract,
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

function parsePublishedPlan(manifest: string, side: 'candidate' | 'baseline') {
  try {
    return parseSuite(manifest);
  } catch {
    throw new AcceptanceInputError(
      'ACCEPTANCE_INPUT_INVALID',
      `Invalid ${side} acceptance plan ${suiteManifest}. Run evidence export --tests in that workspace to regenerate the plan and retry.`,
      true,
    );
  }
}

/** Bind the disk plan to the current model and settings. Baselines are rebuilt from their own model. */
async function bindPlan(source: Sample, diskPlan?: AcceptancePlan) {
  const { document, contract: release, effectiveConfig, sourceDigest } = source;
  const published = release?.document;
  const contractDigest = published && inputDigest(published);
  const acceptanceSource: AcceptanceSnapshot =
    !diskPlan && published
      ? {
          kind: 'published',
          artifactDigest: `sha256:${inputDigest({
            contract: inputDigest(withoutContractExamples(published)),
          })}`,
        }
      : { kind: 'workspace' };
  const { compiledAcceptance, delivery, contract, operationBindings } =
    await projectDeliverables(document, {
      effectiveConfig,
      openapi: !!published,
      tests: true,
      published: published as unknown as DeliveryContract | undefined,
      acceptanceSource,
    });
  if (published && contractDigest !== inputDigest(contract)) stale();
  if (!compiledAcceptance || !operationBindings)
    throw new AcceptanceInputError('ACCEPTANCE_INPUT_INVALID');
  const plan = diskPlan ?? compiledAcceptance.plan;
  const planDigest = acceptancePlanDigest(plan);
  if (diskPlan && planDigest !== acceptancePlanDigest(compiledAcceptance.plan))
    stale();
  const { development: _development, ...deliveryConfig } =
    effectiveConfig.delivery;
  const identity = {
    sourceDigest,
    configDigest: inputDigest({ ...effectiveConfig, delivery: deliveryConfig }),
    suiteDigest: planDigest.slice('sha256:'.length),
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
    plan,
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
  retainMissingBaseline = false,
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
          ) {
            if (!retainMissingBaseline)
              throw new AcceptanceInputError(
                'ACCEPTANCE_INPUT_MISSING',
                'The required baseline workspace has no model.',
              );
          } else throw error;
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
    const diskPlan = parsePublishedPlan(source.manifest!, 'candidate');
    // Rebuild from the historical model, but don't silently ignore an old
    // manifest when the checkout also contains a publication.
    if (base && base !== source && base.manifest !== undefined)
      parsePublishedPlan(base.manifest, 'baseline');
    const current = await bindPlan(source, diskPlan);
    active();
    const baseline = base && (await bindPlan(base));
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
      error.message.startsWith('OPENAPI_BASELINE_MISSING:')
    )
      throw new AcceptanceInputError('ACCEPTANCE_INPUT_MISSING', error.message);
    if (
      error instanceof Error &&
      /^(?:OPENAPI_SPLIT_OBSOLETE|OPENAPI_BASELINE_UNOWNED):/.test(
        error.message,
      )
    )
      throw new AcceptanceInputError(
        'ACCEPTANCE_INPUT_INVALID',
        error.message,
        true,
      );
    if (error instanceof Error && error.message.startsWith('OPENAPI_INVALID:'))
      throw new AcceptanceInputError(
        'ACCEPTANCE_INPUT_INVALID',
        'Invalid OpenAPI publication. Rebuild a single OpenAPI 3.1 document from the corresponding model version.',
        true,
      );
    if (
      error instanceof Error &&
      error.message.startsWith('OPENAPI_BASELINE_MODIFIED:')
    )
      throw new AcceptanceInputError('ACCEPTANCE_INPUT_STALE', error.message);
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
