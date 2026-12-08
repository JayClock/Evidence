import { ipcMain, type WebContents } from 'electron';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
  UpdateDeliverySelectionInput,
} from '@evidence-poc/desktop-contracts/delivery';
import { EVIDENCE_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/ipc';
import { resolveEffectiveWorkspaceConfig } from '@evidence-poc/evidence-acceptance';
import {
  openWorkspace,
  parseDeliverySelection,
  readDeliverySelection,
  readWorkspaceConfig,
  readModelDirectory,
  modelDigestOf,
} from '@evidence-poc/evidence-model-io';
import { planDelivery, writeDelivery } from '@evidence-poc/evidence-api';
import { livePreviewOf, savedDeliveryStatus } from './deliveryProjection';

const failed = (cause: unknown, revision = -1): LiveDeliveryResult => ({
  success: false,
  revision,
  error: cause instanceof Error ? cause.message : String(cause),
});

export function registerDeliveryIpc(
  ownsProject: (sender: WebContents, rootPath: string) => boolean,
  regenerate?: (sender: WebContents, rootPath: string) => void,
): void {
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.deliveryLivePreview,
    async (
      { sender },
      input: LiveDeliveryInput,
    ): Promise<LiveDeliveryResult> => {
      try {
        if (!ownsProject(sender, input.rootPath))
          throw new Error('当前窗口未打开此工作区。');
        return { success: true, analysis: await livePreviewOf(input) };
      } catch (error) {
        return failed(error, input?.revision);
      }
    },
  );
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.updateDeliverySelection,
    async (
      { sender },
      input: UpdateDeliverySelectionInput,
    ): Promise<LiveDeliveryResult> => {
      try {
        if (!ownsProject(sender, input.rootPath))
          throw new Error('当前窗口未打开此工作区。');
        const workspace = openWorkspace(input.rootPath);
        const format = () =>
          resolveEffectiveWorkspaceConfig(
            workspace,
            readWorkspaceConfig(workspace.root),
          ).delivery.hypermediaFormat;
        const hypermediaFormat = format();
        const previous = readDeliverySelection(workspace.root);
        if (
          input.expectedSelection &&
          JSON.stringify(parseDeliverySelection(input.expectedSelection)) !==
            JSON.stringify(previous)
        )
          throw new Error('其他操作已更新接口清单，请核对最新勾选结果。');
        const requested = parseDeliverySelection({
          schemaVersion: '1.0',
          selectedOptionalRouteIds: input.selectedOptionalRouteIds,
        });
        const saved = await readModelDirectory(workspace.model);
        if (saved.issues.length)
          throw new Error(
            saved.issues.map((issue) => issue.message).join('\n'),
          );
        const analysis = await livePreviewOf(
          {
            rootPath: workspace.root,
            revision: input.revision ?? 0,
            document: saved.document,
            baseDocument: input.baseDocument ?? saved.document,
            baseSelection: input.baseSelection ?? previous,
          },
          requested,
          hypermediaFormat,
        );
        if (
          input.expectedModelDigest &&
          analysis.modelDigest !== input.expectedModelDigest
        )
          throw new Error('模型已变更，请刷新接口清单。');
        const selection = {
          schemaVersion: '1.0' as const,
          selectedOptionalRouteIds: analysis.candidateRoutes
            .filter((route) => route.selected && !route.locked)
            .map((route) => route.id)
            .sort(),
        };
        const plan = await planDelivery(
          saved.document,
          analysis.hypermediaFormat,
          selection,
        );
        const savedDraft = await writeDelivery(
          workspace.delivery,
          plan,
          workspace.model,
          {
            selection,
            beforeCommit: async () => {
              const current = await readModelDirectory(workspace.model);
              if (
                !ownsProject(sender, workspace.root) ||
                format() !== hypermediaFormat ||
                modelDigestOf(current.files) !== modelDigestOf(saved.files) ||
                JSON.stringify(previous) !==
                  JSON.stringify(readDeliverySelection(workspace.root))
              )
                throw new Error('工作区已变更，请刷新接口清单。');
            },
          },
        );
        regenerate?.(sender, workspace.root);
        return {
          success: true,
          analysis: {
            ...analysis,
            selection,
            savedDelivery: savedDeliveryStatus(plan, savedDraft),
          },
        };
      } catch (error) {
        return failed(error, input?.revision);
      }
    },
  );
}
