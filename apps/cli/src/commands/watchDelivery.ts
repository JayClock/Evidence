import { setTimeout as pause } from 'node:timers/promises';
import { resolveEffectiveWorkspaceConfig } from '@evidence-poc/evidence-acceptance';
import {
  checkWorkspacePath,
  openWorkspace,
  readDeliverySelection,
  readWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import {
  loadModel,
  planDelivery,
  writeDelivery,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api';
import type { CommandContext } from '../context.js';

/** Watch stable saved inputs. Draft sync never publishes a release. */
export async function watchDelivery(
  root: string,
  explicitFormat: HypermediaFormat | undefined,
  context: CommandContext,
): Promise<number> {
  async function read() {
    const workspace = openWorkspace(root);
    const { index, diagnostics } = await loadModel(workspace.model);
    if (!index)
      throw new Error(
        diagnostics
          .map(({ code, message }) => `${code}: ${message}`)
          .join('\n'),
      );
    const selection = readDeliverySelection(root);
    const { hypermediaFormat: format } = resolveEffectiveWorkspaceConfig(
      workspace,
      readWorkspaceConfig(root),
      { overrides: { hypermediaFormat: explicitFormat } },
    ).delivery;
    return {
      workspace,
      selection,
      format,
      document: index.document,
      key: JSON.stringify([index.modelDigest, selection, format]),
    };
  }
  let synced: string | undefined;
  let observed: string | undefined;
  let lastError: string | undefined;
  for (;;) {
    try {
      const { key, document, workspace, selection, format } = await read();
      const stable = observed === key;
      observed = key;
      if (stable && key !== synced) {
        const plan = await planDelivery(document, format, selection);
        checkWorkspacePath(root, workspace.delivery, 'directory');
        const result = await writeDelivery(
          workspace.delivery,
          plan,
          workspace.model,
          {
            beforeCommit: async () => {
              if ((await read()).key !== key)
                throw new Error(
                  'SOURCE_CHANGED: model changed while projecting the OpenAPI draft',
                );
            },
          },
        );
        for (const { code, message } of plan.issues)
          context.stderr(`${code}: ${message}`);
        context.stdout(
          `OpenAPI draft: ${result.status} (${result.changedFiles.length} files updated).`,
        );
        synced = key;
      }
      lastError = undefined;
    } catch (error) {
      observed = undefined;
      const message = error instanceof Error ? error.message : String(error);
      if (message !== lastError) context.stderr(message);
      lastError = message;
    }
    await pause(500);
  }
}
