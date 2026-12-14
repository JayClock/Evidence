import path from 'node:path';

import { assertValidDomainModel } from '@evidence/schema';
import { serializeDomainModel } from '@evidence/model-core';
import {
  synthesizeReadStories,
  readWorkspaceDeliverableInputs,
} from '@evidence/delivery-pipeline';
import {
  syncManagedDirectory,
  readModelDirectory,
  writeWorkspaceFile,
} from '@evidence/model-io';
import {
  compileWorkspaceStoryContext,
  renderStoryReports,
  renderStoryText,
} from '@evidence/delivery-pipeline';
import { projectModelStories } from '@evidence/model-core';
import { compactCanonicalJson, prettyCanonicalJson } from '@evidence/schema';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace, loadModel } from '../model.js';

export async function storyCommand(
  options: CommandOptions,
  context: CommandContext,
  action?: string,
): Promise<number> {
  if (action && action !== 'sync-reads')
    throw new Error(`Unknown story action ${action}`);
  if (action === 'sync-reads') {
    const workspace = getWorkspace(context, options);
    const { document, issues, files } = await readModelDirectory(
      workspace.model,
    );
    if (issues.length) throw new Error(issues.map((i) => i.message).join('\n'));
    const { hypermedia } =
      readWorkspaceDeliverableInputs(workspace).effectiveConfig.delivery;
    document.readStories = synthesizeReadStories(document, {
      exposeTopLevelCollections: hypermedia.exposeTopLevelCollections,
    });
    assertValidDomainModel(document);
    const reads = serializeDomainModel(document).filter((f) =>
      f.path.startsWith('read-stories/'),
    );
    const managed = (content: string) =>
      JSON.parse(content).origin === 'ai_derived';
    const previousFiles = new Map(files.map((f) => [f.path, f.content]));
    const desired = new Map(
      reads.filter((f) => managed(f.content)).map((f) => [f.path, f.content]),
    );
    const obsolete = files.filter(
      (f) =>
        f.path.startsWith('read-stories/') &&
        managed(f.content) &&
        !desired.has(f.path),
    );
    await syncManagedDirectory({
      directory: workspace.model,
      files: desired,
      lockName: '.sync-reads.lock',
      checkOwner: (read) => {
        for (const [name, content] of previousFiles)
          if (read(name)?.toString('utf8') !== content)
            throw new Error(`Source changed: ${name}`);
        for (const name of desired.keys())
          if (
            previousFiles.has(name)
              ? !managed(previousFiles.get(name)!)
              : read(name)
          )
            throw new Error(`Cannot replace ${name}`);
      },
      obsoletePaths: () => obsolete.map((f) => f.path),
    });
    context.stdout(`已同步 ${reads.length} 个查阅故事`);
    return 0;
  }
  const format = stringOption(options.format) ?? 'markdown';
  if (!['text', 'markdown', 'json'].includes(format))
    throw new Error('--format must be text, markdown or json');
  const targetFlow = stringOption(options.flow);
  const workspace = getWorkspace(context, options);
  const exportStory = options.export === true;
  const compact = options.compact === true;
  const model = await loadModel(workspace.model);
  const { readiness, delivery } = compileWorkspaceStoryContext(
    workspace,
    model,
  );
  const { projections } = projectModelStories(model, {
    readiness,
    targetFlowId: targetFlow,
    strict: true,
    allFlows: true,
  });
  if (targetFlow !== undefined && projections.length === 0) {
    context.stderr(`未找到 ID 为 '${targetFlow}' 的业务流。`);
    return 1;
  }

  const journeyId =
    targetFlow && projections[0]?.journey ? targetFlow : undefined;
  const markdownFile = journeyId ? 'journeys.md' : 'story.md';
  const reports =
    format === 'markdown'
      ? renderStoryReports(model, delivery, projections, { compact, journeyId })
      : undefined;
  const content =
    format === 'json'
      ? compact
        ? compactCanonicalJson(projections)
        : prettyCanonicalJson(projections)
      : format === 'text'
        ? renderStoryText(projections, {
            compact,
            color: context.color && !exportStory,
          })
        : reports![markdownFile];
  if (exportStory) {
    const extension =
      format === 'markdown' ? 'md' : format === 'text' ? 'txt' : 'json';
    const fullExportPath = path.join(
      workspace.stories,
      reports ? markdownFile : `story.${extension}`,
    );
    await writeWorkspaceFile(
      workspace.root,
      fullExportPath,
      `${content.trimEnd()}\n`,
    );
    if (reports && !targetFlow)
      await writeWorkspaceFile(
        workspace.root,
        path.join(workspace.stories, 'journeys.md'),
        reports['journeys.md'],
      );
    context.stdout(`业务故事已成功导出至: ${fullExportPath}`);
  } else {
    context.stdout(content.trimEnd());
  }
  return 0;
}
