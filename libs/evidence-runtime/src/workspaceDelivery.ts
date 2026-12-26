// Keep export --watch independent of host configuration's process signal hooks.
import path from 'node:path';
import { verificationStages } from '@evidence/acceptance-compiler/products';
import { rebuildMarkdown } from '@evidence/delivery-pipeline';
import {
  readWorkspaceJson,
  workspacePaths,
  writeWorkspaceFile,
} from '@evidence/model-io';
import { withWorkspaceLease } from './lease.js';
import { renderReportMarkdown } from './verificationReports.js';

export async function renderPublishedMarkdown(root: string, report?: string) {
  const workspace = workspacePaths(root);
  return withWorkspaceLease([workspace.root], async () => {
    if (!report) return rebuildMarkdown(workspace);
    if (![...verificationStages, 'dod-smoke'].includes(report))
      throw new Error(`Unknown report: ${report}`);
    const input = path.join(workspace.reports, `${report}.json`);
    const output = path.join(workspace.reports, `${report}.md`);
    let content: string;
    try {
      const saved = readWorkspaceJson(workspace.root, input);
      content = renderReportMarkdown(saved);
    } catch (cause) {
      throw new Error(`${input}: ${String(cause)}`, { cause });
    }
    await writeWorkspaceFile(workspace.root, output, content);
    return [path.relative(workspace.root, output)];
  });
}
export {
  deliverWorkspace,
  deliveryVerification,
  implementationImpact,
  reviewRemovals,
  type DeliveryOptions,
  type DeliveryResult,
} from './delivery.js';
export {
  queryWorkspaceImplementation,
  readDevelopmentSummary,
  startWorkspaceMock,
} from '@evidence/delivery-pipeline';
export {
  watchWorkspaceDelivery,
  type WatchWorkspaceDeliveryOptions,
  type WatchWorkspaceDeliveryResult,
} from './watchWorkspaceDelivery.js';
