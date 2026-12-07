import { setTimeout as pause } from 'node:timers/promises';
import {
  checkWorkspacePath,
  openWorkspace,
  readDeliverySelection,
  readWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import {
  loadModel,
  releaseFilesOf,
  readWorkspaceDeploymentOverlay,
  readPublishedHypermediaFormat,
  writeOutput,
  planContextDelivery,
  verifyContextDelivery,
  writeContextDelivery,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api';
import { verifyDeliverables } from './verifyDeliverables.js';
import type { CommandContext } from '../context.js';

/** Desktop syncs live edits; the CLI only ever syncs a stable saved source. */
export async function exportContexts(
  root: string,
  {
    verify,
    watch,
    explicitFormat,
    explicitFile,
  }: {
    verify: boolean;
    watch: boolean;
    explicitFile?: string;
    explicitFormat?: HypermediaFormat;
  },
  context: CommandContext,
): Promise<number> {
  const read = async () => {
    const workspace = openWorkspace(root);
    const { index, diagnostics } = await loadModel(workspace.model);
    if (!index)
      throw new Error(
        diagnostics
          .map(({ code, message }) => `${code}: ${message}`)
          .join('\n'),
      );
    const selection = readDeliverySelection(workspace.root);
    const { delivery } = readWorkspaceConfig(root);
    const hypermediaFormat =
      explicitFormat ??
      delivery?.hypermediaFormat ??
      readPublishedHypermediaFormat(root);
    const overlay = readWorkspaceDeploymentOverlay(
      root,
      delivery?.deploymentOverlay,
      explicitFile,
    );
    return {
      overlay,
      hypermediaFormat,
      document: index.document,
      selection,
      key: JSON.stringify([
        index.modelDigest,
        selection,
        overlay,
        hypermediaFormat,
      ]),
    };
  };
  let synced: string | undefined;
  let observed: string | undefined;
  let lastError: string | undefined;
  do {
    try {
      const { key, document, selection, overlay, hypermediaFormat } =
        await read();
      const stable = !watch || key === observed;
      observed = key;
      if (stable && key !== synced) {
        const plan = await planContextDelivery(
          document,
          hypermediaFormat,
          selection,
        );
        const ensureCurrent = async () => {
          if ((await read()).key !== key)
            throw new Error(
              'SOURCE_CHANGED: model changed while projecting API contracts',
            );
        };
        await ensureCurrent();
        for (const { code, message } of plan.warnings)
          context.stderr(`${code}: ${message}`);
        const {
          root: project,
          delivery: out,
          model,
          release,
        } = openWorkspace(root);
        checkWorkspacePath(project, release, 'directory');
        const files = Object.fromEntries(
          releaseFilesOf(
            plan.release,
            overlay && { model: document, overlay },
          ).map(({ path, content }) => [path, content]),
        );
        const releaseStatus = verifyDeliverables(release, files);
        checkWorkspacePath(project, out, 'directory');
        if (verify) {
          const stale = [
            ...verifyContextDelivery(out, plan, model),
            ...[
              ...releaseStatus.staleFiles,
              ...releaseStatus.extraFiles,
              ...releaseStatus.missingFiles,
            ].map((file) => `release/${file}`),
          ];
          if (stale.length)
            context.stderr(
              stale.map((file) => `OUT_OF_SYNC: ${file}`).join('\n'),
            );
          else
            context.stdout(
              'Context API drafts synchronized (no files written).',
            );
          return stale.length ? 1 : 0;
        }
        const result = await writeContextDelivery(out, plan, model, {
          beforeCommit: ensureCurrent,
        });
        if (!releaseStatus.synchronized) writeOutput(release, files);
        context.stdout(
          `Context API drafts: ${result.synced} synced, ${result.blocked} blocked (${result.changedFiles.length} files updated).`,
        );
        synced = key;
      }
      lastError = undefined;
    } catch (error) {
      if (!watch) throw error;
      observed = undefined;
      const message = error instanceof Error ? error.message : String(error);
      if (message !== lastError) context.stderr(message);
      lastError = message;
    }
    if (watch) await pause(500);
  } while (watch);
  return 0;
}
