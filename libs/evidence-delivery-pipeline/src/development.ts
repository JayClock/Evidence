import path from 'node:path';
import { z } from 'zod';
import { bindDefaultProduct } from '@evidence/acceptance-compiler/products';
import {
  readWorkspaceFile,
  WORKSPACE_RELATIVE_PATHS,
  type WorkspaceDeliveryConfig,
} from '@evidence/model-io';
import {
  digestBytes,
  equalJsonData,
  prettyCanonicalJson,
} from '@evidence/schema';
import type { DevelopmentScenarios } from './developmentScenarios.js';

const { developmentDir, releaseDir, acceptanceDir } = WORKSPACE_RELATIVE_PATHS;
const typesFile = 'types/api.d.ts';
const scenariosFile = 'mock/scenarios.json';
const handlersFile = 'mock/msw/handlers.ts';
export const developmentManifest = 'manifest.json';
const generator = 'openapi-typescript@7.13.0 / typescript@6.0.3';
const options = { defaultNonNullable: false, silent: true };
const replayVersion = '1';
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const file = <T extends string>(name: T) =>
  z.strictObject({ path: z.literal(name), digest });
const manifestSchema = z
  .strictObject({
    kind: z.literal('DevelopmentManifest'),
    modelId: z.string().min(1),
    types: z
      .strictObject({
        target: z.literal('typescript'),
        generator: z.string(),
        options: z.record(z.string(), z.boolean()),
        openapi: digest,
        output: file(typesFile),
      })
      .optional(),
    mock: z
      .strictObject({
        targets: z.array(z.enum(['http', 'msw'])).min(1),
        generator: z.string(),
        openapi: digest,
        plan: digest,
        scenarios: file(scenariosFile),
        handlers: file(handlersFile).optional(),
        stale: z.boolean(),
        flows: z.array(z.string()),
        unsupported: z.array(
          z.strictObject({
            flowId: z.string(),
            occurrenceId: z.string(),
            reason: z.string(),
          }),
        ),
      })
      .optional(),
  })
  .refine(
    ({ types, mock }) =>
      !!(types || mock) &&
      (!mock ||
        (mock.targets.length === new Set(mock.targets).size &&
          mock.targets.includes('msw') === !!mock.handlers)),
  );
export type DevelopmentManifest = z.infer<typeof manifestSchema>;
export interface DevelopmentSummary {
  types: string[];
  mock: string[];
  flows: string[];
  unsupported: { flowId: string; occurrenceId: string; reason: string }[];
  stale: boolean;
}
type Files = Readonly<Record<string, string>>;

function summary({ types, mock }: DevelopmentManifest): DevelopmentSummary {
  return {
    types: types ? [types.target] : [],
    mock: mock?.targets ?? [],
    flows: mock?.flows ?? [],
    unsupported: mock?.unsupported ?? [],
    stale: mock?.stale ?? false,
  };
}

function coverage({ data }: DevelopmentScenarios) {
  return {
    flows: data.flows.map(({ flowId }) => flowId),
    unsupported: data.unsupported.map(({ flowId, occurrenceId, reason }) => ({
      flowId,
      occurrenceId,
      reason,
    })),
  };
}

// The product registry loads optional generators only for selected targets. In
// particular an ordinary export must not load the TypeScript compiler or replay.
const declarations = bindDefaultProduct(
  'export',
  'development.typescript',
  'pipeline.typescript',
  async (openapi: string) => {
    const {
      default: openapiTS,
      astToString,
      COMMENT_HEADER,
    } = await import('openapi-typescript');
    const { default: ts } = await import('typescript');
    return (
      COMMENT_HEADER +
      astToString(await openapiTS(openapi, options), {
        formatOptions: {
          newLine: ts.NewLineKind.LineFeed,
          removeComments: false,
        },
      })
    );
  },
);
const writeManifest = bindDefaultProduct(
  'export',
  'development.manifest',
  'pipeline.developmentManifest',
  (manifest: DevelopmentManifest) =>
    prettyCanonicalJson(manifestSchema.parse(manifest)),
);

/** Project only the exact checked bytes which will be staged in this publication. */
export async function renderDevelopment(
  modelId: string,
  selection: WorkspaceDeliveryConfig['development'],
  openapi: string | undefined,
  plan: string | undefined,
  previous?: DevelopmentManifest,
) {
  const files: Record<string, string> = {};
  const manifest: DevelopmentManifest = {
    kind: 'DevelopmentManifest',
    modelId,
  };
  function output<T extends string>(name: T, content: string) {
    files[name] = content;
    return { path: name, digest: digestBytes(content) };
  }
  if (openapi && selection?.types?.length) {
    manifest.types = {
      target: 'typescript',
      generator,
      options,
      openapi: digestBytes(openapi),
      output: output(typesFile, await declarations(openapi)),
    };
  }
  if (openapi && plan && selection?.mock?.length) {
    const { projectDevelopmentScenarios } = await import(
      './developmentScenarios.js'
    );
    const project = bindDefaultProduct(
      'export',
      'development.scenarios',
      'pipeline.scenarios',
      projectDevelopmentScenarios,
    );
    const scenarios = project(JSON.parse(openapi), JSON.parse(plan));
    manifest.mock = {
      targets: [...selection.mock].sort(),
      generator: replayVersion,
      stale: false,
      openapi: digestBytes(openapi),
      plan: digestBytes(plan),
      scenarios: output(scenariosFile, prettyCanonicalJson(scenarios)),
      ...coverage(scenarios),
    };
    if (selection.mock.includes('msw')) {
      const { renderMswHandlers } = await import('./developmentReplay.js');
      const handlers = bindDefaultProduct(
        'export',
        'development.msw',
        'pipeline.msw',
        renderMswHandlers,
      );
      manifest.mock.handlers = output(handlersFile, handlers());
    }
  } else if ((!openapi || !plan) && previous) {
    // A partial publication can invalidate an old batch but can never bless it again.
    if (!openapi || !selection?.types?.length) manifest.types = previous.types;
    if (previous.mock) {
      const mock = previous.mock;
      manifest.mock = {
        ...mock,
        stale:
          mock.stale ||
          !!(
            (openapi && digestBytes(openapi) !== mock.openapi) ||
            (plan && digestBytes(plan) !== mock.plan)
          ),
      };
    }
  }
  if (manifest.types || manifest.mock)
    files[developmentManifest] = writeManifest(manifest);
  return files;
}

function outputs(manifest: DevelopmentManifest) {
  return [
    manifest.types?.output,
    manifest.mock?.scenarios,
    manifest.mock?.handlers,
  ].filter((item) => item !== undefined);
}

export function readDevelopmentManifest(root: string) {
  const bytes = readWorkspaceFile(
    root,
    path.join(root, developmentDir, developmentManifest),
  );
  if (!bytes) return;
  const manifest = manifestSchema.parse(JSON.parse(bytes.toString('utf8')));
  if (!bytes.equals(Buffer.from(prettyCanonicalJson(manifest))))
    throw Error('DEVELOPMENT_UNOWNED: manifest.json');
  return manifest;
}

/** Only the previous, canonical manifest may authorize replacement or retirement. */
export function developmentChanges(
  root: string,
  modelId: string,
  files: Files,
  full: boolean,
  previous: DevelopmentManifest | undefined,
) {
  const owned = new Map<string, string>();
  if (previous) {
    if (
      previous.modelId !== modelId ||
      !equalJsonData(previous, readDevelopmentManifest(root))
    )
      throw Error('DEVELOPMENT_UNOWNED: manifest.json');
    for (const item of outputs(previous)) owned.set(item.path, item.digest);
    owned.set(developmentManifest, digestBytes(prettyCanonicalJson(previous)));
  }
  const changes = [];
  for (const name of new Set([
    ...Object.keys(files),
    ...(full ? owned.keys() : []),
  ])) {
    const file = path.join(root, developmentDir, name);
    const prior = readWorkspaceFile(root, file);
    if (prior && digestBytes(prior) !== owned.get(name))
      throw Error(
        `DEVELOPMENT_UNOWNED: preserve local changes to ${name} before exporting`,
      );
    const content = files[name];
    changes.push({
      file,
      previous: prior,
      content: content === undefined ? null : Buffer.from(content),
    });
  }
  return changes;
}

export function retiredDevelopmentFiles(
  previous: DevelopmentManifest,
  files: Files,
) {
  return [
    developmentManifest,
    ...outputs(previous).map(({ path }) => path),
  ].filter((name) => !Object.hasOwn(files, name));
}

export function developmentNavigation(files: Files) {
  const bytes = files[developmentManifest];
  if (!bytes) return;
  const manifest = manifestSchema.parse(JSON.parse(bytes));
  const scenarios = files[scenariosFile];
  if (
    scenarios &&
    (digestBytes(scenarios) !== manifest.mock?.scenarios.digest ||
      !equalJsonData(coverage(JSON.parse(scenarios)), {
        flows: manifest.mock.flows,
        unsupported: manifest.mock.unsupported,
      }))
  )
    throw Error('DEVELOPMENT_SCENARIOS_MISMATCH');
  return summary(manifest);
}

function publication(root: string) {
  const manifest = readDevelopmentManifest(root);
  if (!manifest) return;
  const info = summary(manifest);
  const read = (directory: string, name: string) =>
    readWorkspaceFile(root, path.join(root, directory, name));
  const contract = read(releaseDir, 'openapi.json');
  const openapi = contract && digestBytes(contract);
  const { types, mock } = manifest;
  if (
    types &&
    (types.openapi !== openapi ||
      types.generator !== generator ||
      !equalJsonData(types.options, options))
  )
    info.stale = true;
  let scenarios: DevelopmentScenarios | undefined;
  for (const item of outputs(manifest)) {
    const bytes = read(developmentDir, item.path);
    if (!bytes || digestBytes(bytes) !== item.digest) info.stale = true;
    else if (item.path === scenariosFile)
      scenarios = JSON.parse(bytes.toString('utf8'));
  }
  if (mock) {
    const plan = read(acceptanceDir, 'evidence-acceptance.json');
    if (
      mock.generator !== replayVersion ||
      mock.openapi !== openapi ||
      !plan ||
      digestBytes(plan) !== mock.plan ||
      scenarios?.kind !== 'DevelopmentScenarios' ||
      scenarios.source.modelId !== manifest.modelId ||
      !equalJsonData(
        scenarios.source,
        JSON.parse(plan.toString('utf8')).source,
      ) ||
      !equalJsonData(coverage(scenarios), {
        flows: mock.flows,
        unsupported: mock.unsupported,
      })
    )
      info.stale = true;
  }
  return { info, scenarios };
}

export function readDevelopmentSummary(root: string) {
  return publication(root)?.info;
}

export async function startWorkspaceMock(
  root: string,
  flowId: string,
  port: number,
) {
  let published;
  try {
    published = publication(root);
    if (
      !published?.info.mock.includes('http') ||
      published.info.stale ||
      !published.scenarios
    )
      throw Error('HTTP mock disabled, missing or stale');
  } catch (cause) {
    throw Error(
      'DEVELOPMENT_INVALID: enable delivery.development.mock ["http"] and run a full evidence export. 请重新完整导出。',
      { cause },
    );
  }
  const { startDevelopmentMock } = await import('./developmentReplay.js');
  return startDevelopmentMock({ scenarios: published.scenarios, flowId, port });
}
