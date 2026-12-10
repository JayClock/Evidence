import path from 'node:path';
import { writeWorkspaceFile } from '@evidence/model-io';
import { compileWorkspaceStoryReadiness } from '@evidence/delivery-pipeline';
import { projectModelStories } from '@evidence/model-core';
import { compactCanonicalJson, prettyCanonicalJson } from '@evidence/schema';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace, loadModel } from '../model.js';
import { renderStoryMarkdown, renderStoryText } from '../ui/storyReporter.js';

export async function storyCommand(
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const format = stringOption(options.format) ?? 'markdown';
  if (!['text', 'markdown', 'json'].includes(format))
    throw new Error('--format must be text, markdown or json');
  const targetFlow = stringOption(options.flow);
  const workspace = getWorkspace(context, options);
  const exportStory = options.export === true;
  const compact = options.compact === true;
  const model = await loadModel(workspace.model);
  const storyReadiness = compileWorkspaceStoryReadiness(workspace, model);
  const { projections } = projectModelStories(model, {
    readiness: storyReadiness,
    targetFlowId: targetFlow,
    strict: true,
    allFlows: true,
  });
  if (targetFlow !== undefined && projections.length === 0) {
    context.stderr(`未找到 ID 为 '${targetFlow}' 的业务流。`);
    return 1;
  }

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
        : renderStoryMarkdown(projections, { compact });
  if (exportStory) {
    const extension =
      format === 'markdown' ? 'md' : format === 'text' ? 'txt' : 'json';
    const fullExportPath = path.join(workspace.stories, `story.${extension}`);
    await writeWorkspaceFile(
      workspace.root,
      fullExportPath,
      `${content.trimEnd()}\n`,
    );
    context.stdout(`业务故事已成功导出至: ${fullExportPath}`);
  } else {
    context.stdout(content.trimEnd());
  }
  return 0;
}
