import { lstatSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  renderDeliverables,
  renderGithubWorkflows,
  suiteManifest,
} from '@evidence-poc/evidence-acceptance';
import {
  readWorkspaceDeploymentOverlay,
  readPublishedHypermediaFormat,
  buildDeliveryRoutes,
  resolveEffectiveRoutes,
  buildDeliveryTopology,
  writeOutput,
} from '@evidence-poc/evidence-api';
import {
  readDeliverySelection,
  checkManagedFiles,
  checkWorkspacePath,
  mergeManagedSection,
  verifyManagedSection,
  writeManagedFiles,
  readWorkspaceConfig,
  writeWorkspaceFile,
  DEFAULT_WORKSPACE_CONFIG,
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
  const config = readWorkspaceConfig(workspace.root);
  const { delivery: configured, acceptance } = config;
  const explicitFormat = stringOption(values.hypermedia);
  if (
    explicitFormat !== undefined &&
    explicitFormat !== 'hal' &&
    explicitFormat !== 'hal-forms'
  )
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
      { verify, watch, explicitFormat, explicitFile },
      context,
    );
  }
  const hypermediaFormat =
    explicitFormat ??
    configured?.hypermediaFormat ??
    readPublishedHypermediaFormat(workspace.root);
  const model = await loadModel(workspace.model);
  const openapi = !githubOnly && (values.openapi === true || !values.tests);
  const tests = !githubOnly && (values.tests === true || !values.openapi);
  if (tests)
    checkWorkspacePath(workspace.root, workspace.acceptance, 'directory');
  const explicitBruno =
    typeof values.bruno === 'boolean' ? values.bruno : undefined;
  const configuredBruno = explicitBruno ?? configured?.bruno;
  const bruno =
    configuredBruno ??
    (DEFAULT_WORKSPACE_CONFIG.delivery.bruno &&
      (!verify ||
        !tests ||
        !lstatSync(path.join(workspace.acceptance, suiteManifest), {
          throwIfNoEntry: false,
        }) ||
        Boolean(
          lstatSync(path.join(workspace.acceptance, 'bruno.json'), {
            throwIfNoEntry: false,
          }),
        )));
  const agentsMd =
    typeof values.agentsMd === 'boolean'
      ? values.agentsMd
      : (configured?.agentsMd ?? DEFAULT_WORKSPACE_CONFIG.delivery.agentsMd);
  const github =
    typeof values.github === 'boolean'
      ? values.github
      : githubOnly ||
        (configured?.githubWorkflows ??
          DEFAULT_WORKSPACE_CONFIG.delivery.githubWorkflows);
  const selection = readDeliverySelection(workspace.root);
  const delivery = githubOnly
    ? undefined
    : await renderDeliverables(model, {
        openapi,
        deploymentOverlay:
          openapi || (tests && bruno)
            ? readWorkspaceDeploymentOverlay(
                workspace.root,
                configured?.deploymentOverlay,
                explicitFile,
              )
            : undefined,
        tests,
        bruno,
        selection,
        hypermediaFormat,
      });
  const acceptanceFiles = delivery?.files ?? {};
  for (const warning of delivery?.warnings ?? [])
    context.stderr(`${warning.code}: ${warning.message}`);
  const workflows = !github
    ? undefined
    : renderGithubWorkflows(
        delivery ??
          buildDeliveryTopology(
            model,
            resolveEffectiveRoutes(model, buildDeliveryRoutes(model), selection)
              .effectiveRoutes,
          ),
        hypermediaFormat,
        {
          concurrency: acceptance?.concurrency,
          bruno,
          agentsMd,
          workspaceDelivery: configured,
        },
      );
  const managed =
    workflows &&
    checkManagedFiles(workspace.root, workflows, { forWrite: !verify });
  const outputs: [string, Record<string, string>, boolean?][] = [];
  if (openapi && delivery)
    outputs.push([workspace.release, delivery.releaseFiles]);
  if (tests) outputs.push([workspace.acceptance, acceptanceFiles, !bruno]);
  for (const [directory] of outputs)
    checkWorkspacePath(workspace.root, directory, 'directory');
  const workspaceIndex = delivery && {
    ...delivery.workspaceIndex,
    file: path.join(workspace.root, delivery.workspaceIndex.path),
  };
  if (workspaceIndex)
    checkWorkspacePath(workspace.root, workspaceIndex.file, 'file');
  const agentEntries = [];
  if (delivery && agentsMd) {
    const block = delivery.agentsEntryBlock;
    for (const name of ['AGENTS.md', 'CLAUDE.md']) {
      const file = path.join(workspace.root, name);
      checkWorkspacePath(workspace.root, file, 'file');
      const exists = lstatSync(file, { throwIfNoEntry: false });
      if (!exists && name === 'CLAUDE.md') continue;
      const bytes = exists ? readFileSync(file) : Buffer.alloc(0);
      const status = verifyManagedSection(bytes, block);
      if (verify) agentEntries.push({ name, status });
      else if (status !== 'synchronized') {
        try {
          agentEntries.push({
            name,
            status,
            content: mergeManagedSection(bytes, block),
          });
        } catch (error) {
          throw new Error(
            `${name}: ${error instanceof Error ? error.message : String(error)}`,
            { cause: error },
          );
        }
      }
    }
  }
  if (verify) {
    const differences = outputs.flatMap(([directory, expected, skipBruno]) => {
      const result = verifyDeliverables(directory, expected, { skipBruno });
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
    if (workspaceIndex) {
      const { file, content, path: relativePath } = workspaceIndex;
      if (!lstatSync(file, { throwIfNoEntry: false }))
        differences.push(`MISSING: ${relativePath}`);
      else if (!readFileSync(file).equals(Buffer.from(content)))
        differences.push(`MODIFIED: ${relativePath}`);
    }
    for (const { name, status } of agentEntries) {
      if (status === 'missing')
        differences.push(`MISSING: ${name} (Evidence section)`);
      if (status === 'stale')
        differences.push(`MODIFIED: ${name} (Evidence section)`);
    }
    if (differences.length) {
      context.stderr(differences.join('\n'));
      return 1;
    }
    context.stdout(
      'Deliverables synchronized (exact byte comparison; no files written).',
    );
    return 0;
  }
  for (const [directory, expected, skipBruno] of outputs) {
    if (verifyDeliverables(directory, expected, { skipBruno }).synchronized)
      continue;
    if (skipBruno) {
      await writeWorkspaceFile(
        workspace.root,
        path.join(directory, suiteManifest),
        expected[suiteManifest]!,
      );
      continue;
    }
    mkdirSync(path.dirname(directory), { recursive: true });
    writeOutput(directory, expected);
  }
  if (workspaceIndex)
    await writeWorkspaceFile(
      workspace.root,
      workspaceIndex.file,
      workspaceIndex.content,
    );
  for (const { name, content } of agentEntries)
    if (content)
      await writeWorkspaceFile(
        workspace.root,
        path.join(workspace.root, name),
        content,
      );
  if (workflows) writeManagedFiles(workspace.root, workflows);
  if (delivery)
    context.stdout(
      `OpenAPI 3.1 validation: PASSED (${delivery.endpointCount} endpoints)\nAcceptance: ${delivery.flowCount} flows, ${delivery.stepCount} steps (Authored: ${delivery.authoredFlowCount}, Derived: ${delivery.derivedFlowCount})`,
    );
  for (const [directory] of outputs) context.stdout(directory);
  if (workflows) context.stdout(workspace.workflows);
  return 0;
}
