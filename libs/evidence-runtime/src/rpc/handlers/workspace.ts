import { deriveModelId } from '../../modelId.js';
import type { EvidenceMcpAppRequest, McpPatchInput } from '@evidence/mcp';
import type { Params } from '@evidence/protocol';
import { createEmptyDomainModel } from '@evidence/schema';
import { listBusinessCounterexamples } from '../../businessCounterexamples.js';
import type { EditorState } from '../../editor.js';
import { checkModel, inspectModel, projectModel } from '../../queries.js';
import { createStarterModels } from '../../starterModels.js';
import { createWorkspaceSettingsService } from '../../workspaceSettingsService.js';
import { createDraft, createWorkspace, isDraft } from '../../workspaces.js';
import {
  editModel,
  operationHandler,
  type SessionHandlers,
  type WorkspaceCall,
} from '../request.js';

async function saveCopy(call: WorkspaceCall, destination: string) {
  const saved = await createWorkspace(destination, call.snapshot.document, {
    githubWorkflows: false,
    businessCounterexamples: listBusinessCounterexamples(call.root),
  });
  return { data: { root: saved.root } };
}

export function createWorkspaceHandlers(
  open: (root: string) => Promise<EditorState>,
  options: { automated?: boolean; drafts?: string; templates?: string },
) {
  const settings = createWorkspaceSettingsService();
  const starters = options.templates
    ? createStarterModels(options.templates)
    : undefined;

  async function create({
    root,
    name,
    templateId = 'blank',
    modelId = deriveModelId(name),
    createDirectory,
  }: Params<'workspace.create'>) {
    const template = starters
      ?.listProjectTemplates()
      .find((t) => t.id === templateId);
    if (!template && templateId !== 'blank')
      throw Error('TEMPLATE_UNAVAILABLE');
    const document =
      template && starters
        ? starters.createStarterDocument(template.id, { modelId, name })
        : createEmptyDomainModel({ name, id: modelId });
    if (root) {
      await createWorkspace(root, document, { createDirectory });
      return open(root);
    }
    if (!options.drafts) throw Error('DRAFT_UNAVAILABLE');
    return open((await createDraft(options.drafts, document)).root);
  }

  const handlers = {
    'workspace.status': (call) =>
      call.view({
        persistence: call.editor.status(),
        artifacts: call.session.automation?.status(),
        seq: call.session.seq,
      }),
    'workspace.settings': async (call) =>
      call.view(
        await settings.readWorkspaceSettings(call.root, (p) => p === call.root),
      ),
    'workspace.snapshot': (call) =>
      call.view({
        ...call.snapshot,
        ...(options.automated && { flows: call.stories().index.flows }),
        root: call.root,
        draft: isDraft(call.root, options.drafts),
        seq: call.session.seq,
      }),
    'workspace.flush': (call) => call.editor.flush(true),
    'workspace.saveCopy': operationHandler<'workspace.saveCopy'>(
      (call, { params }) => saveCopy(call, params.destination),
    ),
    'workspace.saveDraft': operationHandler<'workspace.saveDraft'>(
      async (call, { params }) => {
        await call.requireSavedAtRevision();
        if (!isDraft(call.root, options.drafts)) throw Error('NOT_DRAFT');
        return saveCopy(call, params.destination);
      },
    ),
    'workspace.configure': operationHandler<'workspace.configure'>(
      async (call, { params }) => {
        await call.requireSavedAtRevision();
        const { snapshot } = await settings.updateWorkspaceSettings(
          {
            rootPath: call.root,
            expectedRevision: params.configRevision,
            config: params.config,
          },
          (p) => p === call.root,
        );
        call.session.previews.invalidate();
        call.session.automation?.schedule();
        return { data: snapshot, revision: call.editor.state().revision };
      },
    ),
    'workspace.regenerate': operationHandler<'workspace.regenerate'>(
      async (call) => {
        await call.requireSavedAtRevision();
        call.session.automation?.schedule();
        return { data: {}, revision: call.editor.state().revision };
      },
    ),
    'mcp.read': async (call, { params }) => {
      const message = params.request as EvidenceMcpAppRequest;
      if (message.method === 'commit_model_operator')
        throw Error('INVALID_PARAMS');
      return call.view({
        value: await call.session.mcp().handle(params.sessionId, message),
      });
    },
    'mcp.write': operationHandler<'mcp.write'>(async (call, { params }) => {
      await call.requireSavedAtRevision();
      const data = await call.session.mcp().handle(params.sessionId, {
        method: 'commit_model_operator',
        request: params.request as unknown as McpPatchInput,
        operationId: params.mcpOperationId,
        trackOperation: params.trackOperation,
      });
      return { data, revision: call.editor.state().revision };
    }),
    'story.syncReads': editModel,
    'model.apply': editModel,
    'model.undo': editModel,
    'model.redo': editModel,
    'assumption.resolve': editModel,
    'checkpoint.create': editModel,
    'checkpoint.restore': editModel,
    'model.inspect': (call) =>
      call.view(inspectModel(call.root, call.snapshot.document)),
    'model.compile': (call) =>
      call.view({ document: projectModel(call.snapshot.document, 'compile') }),
    'model.lineage': (call) =>
      call.view({ document: projectModel(call.snapshot.document, 'lineage') }),
    'check.run': (call, { params }) => {
      const { report, valid, pendingAssumptions } = checkModel(
        call.snapshot.document,
        params.scope,
        params.strict,
      );
      return call.view({ ...report, valid, pendingAssumptions });
    },
  } satisfies Partial<SessionHandlers>;

  return { create, handlers };
}
