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
  projectStoryReports,
  renderStoryReports,
  renderStoryText,
} from '@evidence/delivery-pipeline';
import { projectModelStories } from '@evidence/model-core';
import { compactCanonicalJson, prettyCanonicalJson } from '@evidence/schema';
import { openWorkspace } from '@evidence/model-io';
import { withWorkspaceLease } from './lease.js';
import { readCommandModel } from './queries.js';
export function syncReads(root: string) {
  return withWorkspaceLease([root], async () => {
    const workspace = openWorkspace(root);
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
    return reads.length;
  });
}
export function renderStories(
  root: string,
  {
    format,
    targetFlow,
    exportStory,
    compact,
    color,
  }: {
    format: string;
    targetFlow?: string;
    exportStory: boolean;
    compact: boolean;
    color: boolean;
  },
) {
  const render = async () => {
    const workspace = openWorkspace(root);
    const model = await readCommandModel(root);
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
      return undefined;
    }

    const journeyId =
      targetFlow && projections[0]?.journey ? targetFlow : undefined;
    const markdownFile = journeyId ? 'journeys.md' : 'story.md';
    const reports =
      format === 'markdown'
        ? renderStoryReports(
            projectStoryReports(model, delivery, projections),
            {
              compact,
              journeyId,
            },
          )
        : undefined;
    const content =
      format === 'json'
        ? compact
          ? compactCanonicalJson(projections)
          : prettyCanonicalJson(projections)
        : format === 'text'
          ? renderStoryText(projections, {
              compact,
              color: color && !exportStory,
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
      return { file: fullExportPath, content };
    }
    return { content: content.trimEnd() };
  };
  return exportStory ? withWorkspaceLease([root], render) : render();
}
