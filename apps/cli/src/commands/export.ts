import { lstatSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import {
  renderDeliverables,
  renderGithubWorkflows,
} from '@evidence-poc/evidence-acceptance';
import {
  readDeploymentOverlay,
  buildDeliveryRoutes,
  resolveEffectiveRoutes,
  buildDeliveryTopology,
  writeOutput,
} from '@evidence-poc/evidence-api';
import {
  readDeliverySelection,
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

import { verifyDeliverables } from './verifyDeliverables.js';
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
  const overlayPath = stringOption(values.deploymentOverlay);
  const explicitFile = overlayPath && path.resolve(context.cwd, overlayPath);
  if (explicitFile && (githubOnly || (values.tests && !values.openapi)))
    throw new Error('--deployment-overlay requires OpenAPI output');
  if (watch || values.onlyUnblocked) {
    if (values.tests || (watch && verify))
      throw new Error(
        'Context API sync cannot be combined with --tests, or --watch with --verify.',
      );
    checkWorkspacePath(workspace.root, workspace.delivery, 'directory');
    return exportContexts(
      workspace.root,
      { verify, watch, hypermediaFormat, explicitFile },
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
  const selection = readDeliverySelection(workspace.root);
  const delivery = githubOnly
    ? undefined
    : await renderDeliverables(model, {
        openapi,
        deploymentOverlay: openapi
          ? readDeploymentOverlay(workspace.root, explicitFile)
          : undefined,
        tests,
        bruno,
        selection,
        hypermediaFormat,
      });
  const acceptance = delivery?.files ?? {};
  for (const warning of delivery?.warnings ?? [])
    context.stderr(`${warning.code}: ${warning.message}`);
  const workflows =
    values.github === false
      ? undefined
      : renderGithubWorkflows(
          delivery ??
            buildDeliveryTopology(
              model,
              resolveEffectiveRoutes(
                model,
                buildDeliveryRoutes(model),
                selection,
              ).effectiveRoutes,
            ),
          hypermediaFormat,
        );
  const managed =
    workflows &&
    checkManagedFiles(workspace.root, workflows, { forWrite: !verify });
  const outputs: [string, Record<string, string>][] = [];
  if (openapi && delivery)
    outputs.push([workspace.release, delivery.releaseFiles]);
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
