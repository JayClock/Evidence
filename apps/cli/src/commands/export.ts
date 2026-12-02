import { lstatSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  renderDeliverables,
  renderGithubWorkflows,
} from '@evidence-poc/evidence-acceptance';
import { buildDeliveryTopology, writeOutput } from '@evidence-poc/evidence-api';
import {
  checkManagedFiles,
  checkWorkspacePath,
  writeManagedFiles,
} from '@evidence-poc/evidence-model-io';
import { exportContexts } from './exportContexts.js';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace, loadModel } from '../model.js';

export interface ExportVerifyResult {
  readonly synchronized: boolean;
  readonly missingFiles: readonly string[];
  readonly staleFiles: readonly string[];
  readonly extraFiles: readonly string[];
}

/** Exact bytes, no writes, and no symlink traversal in a dedicated output tree. */
export function verifyDeliverables(
  out: string,
  expected: Readonly<Record<string, string>>,
): ExportVerifyResult {
  const existing = new Set<string>();
  const nonRegularFiles = new Set<string>();
  const walk = (dir: string, prefix = ''): void => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }
    for (const entry of entries) {
      const name = prefix + entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), `${name}/`);
      else {
        existing.add(name);
        if (!entry.isFile()) nonRegularFiles.add(name);
      }
    }
  };
  walk(out);
  const missingFiles: string[] = [],
    staleFiles: string[] = [];
  for (const [name, content] of Object.entries(expected)) {
    if (!existing.has(name)) missingFiles.push(name);
    else if (
      nonRegularFiles.has(name) ||
      !readFileSync(path.join(out, name)).equals(Buffer.from(content))
    )
      staleFiles.push(name);
  }
  const extraFiles = [...existing]
    .filter((name) => !Object.hasOwn(expected, name))
    .sort();
  return {
    synchronized:
      !missingFiles.length && !staleFiles.length && !extraFiles.length,
    missingFiles: missingFiles.sort(),
    staleFiles: staleFiles.sort(),
    extraFiles,
  };
}

export async function exportCommand(
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const workspace = getWorkspace(context, values);
  const hypermediaFormat = stringOption(values.hypermedia) ?? 'hal';
  if (hypermediaFormat !== 'hal' && hypermediaFormat !== 'hal-forms')
    throw new Error('--hypermedia must be hal or hal-forms');
  const watch = values.watch === true;
  const verify = values.verify === true;
  const githubOnly = values.githubOnly === true;
  if (
    githubOnly &&
    (values.github === false ||
      values.openapi ||
      values.tests ||
      values.onlyUnblocked ||
      watch)
  )
    throw new Error('--github-only is exclusive with other output selections');
  if (watch || values.onlyUnblocked) {
    if (values.tests || (watch && verify))
      throw new Error(
        'Context API sync cannot be combined with --tests, or --watch with --verify.',
      );
    checkWorkspacePath(workspace.root, workspace.delivery, 'directory');
    return exportContexts(
      workspace.root,
      { verify, watch, hypermediaFormat },
      context,
    );
  }
  const model = await loadModel(workspace.model);
  const openapi = !githubOnly && (values.openapi === true || !values.tests);
  const tests = !githubOnly && (values.tests === true || !values.openapi);
  if (tests)
    checkWorkspacePath(workspace.root, workspace.acceptance, 'directory');
  const bruno =
    values.bruno !== false &&
    (!verify ||
      !tests ||
      !lstatSync(path.join(workspace.acceptance, 'evidence-acceptance.json'), {
        throwIfNoEntry: false,
      }) ||
      Boolean(
        lstatSync(path.join(workspace.acceptance, 'bruno.json'), {
          throwIfNoEntry: false,
        }),
      ));
  const delivery = githubOnly
    ? undefined
    : await renderDeliverables(model, {
        openapi,
        tests,
        bruno,
        hypermediaFormat,
      });
  const { 'openapi.json': contract, ...acceptance } = delivery?.files ?? {};
  const workflows =
    values.github === false
      ? undefined
      : renderGithubWorkflows(
          delivery ?? buildDeliveryTopology(model),
          hypermediaFormat,
        );
  const managed =
    workflows &&
    checkManagedFiles(workspace.root, workflows, { forWrite: !verify });
  const outputs: [string, Record<string, string>][] = [];
  if (openapi && contract !== undefined)
    outputs.push([
      workspace.release,
      { 'openapi.json': contract, ...delivery?.serviceFiles },
    ]);
  if (tests) outputs.push([workspace.acceptance, acceptance]);
  for (const [directory] of outputs)
    checkWorkspacePath(workspace.root, directory, 'directory');
  if (verify) {
    const differences = outputs.flatMap(([directory, expected]) => {
      const result = verifyDeliverables(directory, expected);
      const prefix = path.relative(workspace.root, directory);
      return [
        ...result.missingFiles.map(
          (file) => `MISSING: ${path.join(prefix, file)}`,
        ),
        ...result.staleFiles.map(
          (file) => `MODIFIED: ${path.join(prefix, file)}`,
        ),
        ...result.extraFiles.map((file) => `EXTRA: ${path.join(prefix, file)}`),
      ];
    });
    const describe = (files: readonly string[], label: string) =>
      files.map((file) => `${label}: ${path.relative(workspace.root, file)}`);
    if (managed)
      differences.push(
        ...describe(managed.missing, 'MISSING'),
        ...describe(managed.stale, 'MODIFIED'),
      );
    if (differences.length) {
      context.stderr(differences.join('\n'));
      return 1;
    }
    context.stdout(
      'Deliverables synchronized (exact byte comparison; no files written).',
    );
    return 0;
  }
  for (const [directory, expected] of outputs) {
    if (verifyDeliverables(directory, expected).synchronized) continue;
    mkdirSync(path.dirname(directory), { recursive: true });
    writeOutput(directory, expected);
  }
  if (workflows) writeManagedFiles(workspace.root, workflows);
  if (delivery)
    context.stdout(
      `OpenAPI 3.1 validation: PASSED (${delivery.endpointCount} endpoints)\nAcceptance: ${delivery.flowCount} flows, ${delivery.stepCount} steps`,
    );
  for (const [directory] of outputs) context.stdout(directory);
  if (workflows) context.stdout(workspace.workflows);
  return 0;
}
