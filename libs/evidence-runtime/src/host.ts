import { projectModelStories } from '@evidence/model-core';
import type { AgentTurnFocus } from '@evidence/protocol/agent';
import { createWorkspaceAgent, type AgentPorts } from './workspaceAgent.js';
import {
  AgentTurnCancelledError,
  workspaceAgentSessionDirectory,
} from './agentRuntimeService.js';
import { WorkspaceOwner, WorkspaceQueue } from './workspaceOwner.js';
import { workspaceIdentities } from './lease.js';
import { DetachedWorkspaces } from './detachedWorkspaces.js';
import { automateWorkspace } from './automation.js';
import { bindWorkspaceMcp } from './workspaceMcp.js';
import type { EvidenceMcpAppRequest, McpPatchInput } from '@evidence/mcp';
import {
  analyzeStoryDeleteImpact,
  type ModelSelection,
} from '@evidence/model-session';
import { createWorkspaceSettingsService } from './workspaceSettingsService.js';
import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import {
  MAX_FRAME_BYTES,
  event,
  type Method,
  type Request,
} from '@evidence/protocol';
import {
  compactCanonicalJson,
  equalJsonData,
  deriveModelId,
  createEmptyDomainModel,
} from '@evidence/schema';
import { acceptWorkspace } from './acceptance.js';
import { AcceptanceInputError } from './acceptanceInputs.js';
import { startChainDebug } from './chainDebugService.js';
import {
  deliveryVerification,
  planAndDeliver,
  reviewRemovals,
} from './delivery.js';
import { openEditor, EditorError, type WorkspaceEditor } from './editor.js';
import { PreviewLane } from './previewLane.js';
import { WriteScopeUnresolvedError } from './turnWriteScope.js';
import { checkModel, inspectModel, projectModel } from './queries.js';
import { queryWorkspaceImplementation } from '@evidence/delivery-pipeline';
import { runJourney, simulateStory } from './simulation.js';
import {
  listBusinessCounterexamples,
  runBusinessCounterexamples,
  saveBusinessCounterexample,
} from './businessCounterexamples.js';
import { StoryReader } from './storyService.js';
import { reviewStoryChanges } from './storyChangeReview.js';
import { createStarterModels } from './starterModels.js';
import {
  createDraft,
  isDraft,
  createWorkspace,
  workspaceFingerprint,
} from './workspaces.js';

export const capabilities: Method[] = [
  'shutdown',
  'workspace.open',
  'workspace.create',
  'workspace.snapshot',
  'workspace.saveDraft',
  'workspace.saveCopy',
  'story.syncReads',
  'workspace.flush',
  'workspace.settings',
  'workspace.configure',
  'workspace.status',
  'workspace.regenerate',
  'mcp.read',
  'mcp.write',
  'sensors.run',
  'sensors.latest',
  'agent.state',
  'agent.warm',
  'agent.configure',
  'agent.reset',
  'agent.selection',
  'workspace.close',
  'model.apply',
  'model.undo',
  'model.redo',
  'checkpoint.create',
  'checkpoint.restore',
  'assumption.resolve',
  'check.run',
  'model.compile',
  'model.inspect',
  'model.lineage',
  'story.compare',
  'story.reviewChanges',
  'story.deleteImpact',
  'story.step',
  'story.read',
  'story.simulate',
  'story.counterexamples',
  'story.saveCounterexample',
  'story.runCounterexamples',
  'journey.run',
  'delivery.preview',
  'delivery.context',
  'delivery.verify',
  'delivery.diff',
  'delivery.export',
  'acceptance.run',
  'debug.start',
  'debug.invoke',
  'debug.reset',
  'debug.stop',
  'debug.run',
  'agent.start',
  'agent.reply',
  'agent.cancel',
  'agent.reviewDiscard',
  'approval.resolve',
  'task.cancel',
  'events.resume',
];
type Notification = ReturnType<typeof event.parse>;
type Pending = { controller: AbortController; done: Promise<void> };
type Entry = {
  owner?: WorkspaceOwner;
  identity: string;
  editor: WorkspaceEditor;
  baseline: ReturnType<WorkspaceEditor['snapshot']>['document'];
  stories?: StoryReader;
  previews: PreviewLane;
  seq: number;
  events: Notification[];
  tasks: Map<string, Pending>;
  // Only ordinary Agent tasks can be retried, within their original scope.
  seen: Map<string, { focus?: AgentTurnFocus; prompt: string } | null>;
  exports: Map<string, { key: string; receipt: unknown }>;
  automation?: ReturnType<typeof automateWorkspace>;
  mcp?: ReturnType<typeof bindWorkspaceMcp>;
  agent?: ReturnType<typeof createWorkspaceAgent>;
  turn?: string;
  chains: Map<
    string,
    {
      controller: AbortController;
      revision: number;
      session: Awaited<ReturnType<typeof startChainDebug>>;
    }
  >;
  clients: number;
};
const json = (value: unknown) => JSON.parse(JSON.stringify(value));
export function createRuntimeHost(
  notify: (message: Notification) => void,
  options: {
    acceptsFollowUps?: () => boolean;
    automated?: boolean;
    resolveProfiles?: Parameters<typeof startChainDebug>[2];
    agent?: AgentPorts;
    drafts?: string;
    templates?: string;
  } = {},
) {
  const settings = createWorkspaceSettingsService();
  const starters = options.templates
    ? createStarterModels(options.templates)
    : undefined;
  const sessions = new Map<string, Entry>();
  const roots = new Map<string, Entry>();
  const requests = new WorkspaceQueue();
  const detached = new DetachedWorkspaces();
  let opening = 0;
  let stopping: Promise<void> | undefined;
  function emit(
    entry: Entry,
    revision: number,
    type: Notification['params']['type'],
    data: unknown = {},
    taskId?: string,
  ) {
    const { sessionId } = entry.editor.state();
    const message = event.parse({
      jsonrpc: '2.0',
      method: 'event',
      params: {
        sessionId,
        revision,
        seq: entry.seq + 1,
        type,
        data: json(data),
        ...(taskId !== undefined && { taskId }),
      },
    });
    if (Buffer.byteLength(JSON.stringify(message)) > MAX_FRAME_BYTES) {
      message.params.type = 'failed';
      message.params.data = { code: 'FRAME_TOO_LARGE' };
    }
    entry.seq++;
    entry.events.push(message);
    if (entry.events.length > 128) entry.events.shift();
    notify(message);
  }
  async function open(
    root: string,
    readOnly = false,
    deferInitialArtifacts = false,
  ) {
    const real = realpathSync(root);
    const identity = JSON.stringify([readOnly, ...workspaceIdentities(real)]);
    const current = roots.get(identity);
    if (current) {
      current.clients++;
      if (!deferInitialArtifacts) current.automation?.startInitial();
      return current.editor.state();
    }
    if (sessions.size + opening + detached.size >= 64)
      throw Error('SESSION_LIMIT');
    let owner: WorkspaceOwner | undefined;
    opening++;
    try {
      if (!readOnly) owner = await detached.acquire(real);
      const editor = await openEditor(real, {
        readOnly,
        owner,
        applied: (state, feedback) => {
          entry.stories = undefined;
          entry.previews.invalidate();
          if (!entry.turn) entry.agent?.synchronize(feedback);
          emit(entry, state.revision, 'applied');
        },
        persisted: (saved) => {
          entry.automation?.schedule(saved);
          emit(entry, saved.revision, 'persisted', {
            sourceDigest: saved.sourceDigest,
          });
        },
        status: (status) => {
          if (options.automated)
            emit(entry, status.revision, 'persistence', { status });
          if (status.kind === 'conflict' || status.kind === 'failed')
            emit(entry, status.revision, status.kind);
        },
      });
      const entry: Entry = {
        owner,
        identity,
        editor,
        baseline: editor.snapshot().document,
        previews: new PreviewLane(),
        seq: 0,
        events: [],
        tasks: new Map(),
        seen: new Map(),
        exports: new Map(),
        chains: new Map(),
        clients: 1,
      };
      if (options.automated && owner) {
        try {
          entry.automation = automateWorkspace(editor, owner, (status) =>
            emit(entry, status.revision, 'artifacts', { status }),
          );
          if (!deferInitialArtifacts) entry.automation.startInitial();
        } catch (error) {
          await editor.close(true);
          throw error;
        }
      }
      roots.set(identity, entry);
      sessions.set(editor.state().sessionId, entry);
      return editor.state();
    } catch (error) {
      await owner?.pipeline.drain();
      owner?.release();
      throw error;
    } finally {
      opening--;
    }
  }
  async function stopChain(entry: Entry, id: string) {
    const chain = entry.chains.get(id);
    if (!chain) return;
    entry.chains.delete(id);
    chain.controller.abort();
    await chain.session.close();
  }
  async function close(entry: Entry, discard = false, detach = false) {
    let retire: (() => void) | undefined;
    await entry.editor.close(discard, async () => {
      for (const task of entry.tasks.values()) task.controller.abort();
      for (const id of entry.chains.keys()) await stopChain(entry, id);
      await Promise.allSettled(
        [...entry.tasks.values()].map((task) => task.done),
      );
      await entry.agent?.close();
      entry.agent = undefined;
      if (detach && !discard && entry.automation) {
        const pending = await entry.automation.detach();
        retire = () => detached.retire(entry.editor.root, pending);
      } else await entry.automation?.close(discard);
    });
    entry.previews.invalidate('SESSION_CLOSED');
    entry.stories = undefined;
    entry.mcp?.close();
    sessions.delete(entry.editor.state().sessionId);
    roots.delete(entry.identity);
    if (retire) retire();
    else entry.owner?.release();
  }
  function start(
    entry: Entry,
    taskId: string,
    requestSignal: AbortSignal | undefined,
    execute: (signal: AbortSignal) => Promise<unknown>,
    retry: { focus?: AgentTurnFocus; prompt: string } | null = null,
  ) {
    requestSignal?.throwIfAborted();
    if (entry.seen.has(taskId)) throw Error('TASK_ID_REUSED');
    if (entry.tasks.size >= 8 || entry.seen.size >= 10000)
      throw Error('TASK_LIMIT');
    const { sessionId, revision } = entry.editor.state();
    entry.seen.set(taskId, retry);
    const controller = new AbortController();
    const signal = requestSignal
      ? AbortSignal.any([requestSignal, controller.signal])
      : controller.signal;
    const finish = (
      type: 'completed' | 'cancelled' | 'failed',
      data: unknown,
    ) => {
      entry.tasks.delete(taskId);
      if (entry.turn === taskId) entry.turn = undefined;
      emit(entry, revision, type, data, taskId);
    };
    const done = Promise.resolve()
      .then(() => execute(signal))
      .then(
        // The Agent may already have committed its result and be flushing it.
        (data) =>
          signal.aborted && entry.turn !== taskId
            ? finish('cancelled', {})
            : finish('completed', data),
        (error: unknown) =>
          finish(
            (
              entry.turn === taskId
                ? error instanceof AgentTurnCancelledError
                : signal.aborted
            )
              ? 'cancelled'
              : 'failed',
            signal.aborted
              ? {}
              : error instanceof AcceptanceInputError
                ? { code: error.code }
                : error instanceof WriteScopeUnresolvedError
                  ? { code: error.code, message: error.message }
                  : {},
          ),
      );
    entry.tasks.set(taskId, { controller, done });
    return { sessionId, taskId, accepted: true };
  }
  async function handle(
    request: Request,
    signal?: AbortSignal,
  ): Promise<unknown> {
    signal?.throwIfAborted();
    if (stopping) throw Error('HOST_CLOSING');
    if (request.method === 'agent.cancel' || request.method === 'task.cancel')
      return dispatch(request, signal);
    const params = request.params;
    const entry =
      'sessionId' in params ? sessions.get(params.sessionId) : undefined;
    const paths = entry ? [entry.editor.root] : [];
    if ('root' in params && params.root) paths.push(params.root);
    if ('destination' in params) paths.push(params.destination);
    if (
      request.method === 'delivery.preview' ||
      request.method === 'story.reviewChanges'
    ) {
      // Serialize snapshot capture with edits, not the lifetime of an analysis.
      const { result } = await requests.run(paths, async () => ({
        result: dispatch(request, signal),
      }));
      return result;
    }
    return requests.run(paths, () => dispatch(request, signal));
  }
  async function dispatch(
    request: Request,
    signal?: AbortSignal,
  ): Promise<unknown> {
    signal?.throwIfAborted();
    if (request.method === 'workspace.open')
      return open(
        request.params.root,
        request.params.readOnly,
        request.params.deferInitialArtifacts,
      );
    if (request.method === 'workspace.create') {
      const {
        root,
        name,
        templateId = 'blank',
        modelId = deriveModelId(name),
      } = request.params;
      const template = starters
        ?.listProjectTemplates()
        .find((t) => t.id === templateId);
      if (!template && templateId !== 'blank')
        throw Error('TEMPLATE_UNAVAILABLE');
      const doc =
        template && starters
          ? starters.createStarterDocument(template.id, { modelId, name })
          : createEmptyDomainModel({ name, id: modelId });
      if (root) {
        await createWorkspace(root, doc, {
          createDirectory: request.params.createDirectory,
        });
        return open(root);
      }
      if (!options.drafts) throw Error('DRAFT_UNAVAILABLE');
      return open((await createDraft(options.drafts, doc)).root);
    }
    if (!('sessionId' in request.params)) throw Error('METHOD_NOT_FOUND');
    const { sessionId } = request.params;
    const entry = sessions.get(sessionId);
    if (!entry) throw Error('SESSION_CLOSED');
    const { editor } = entry;
    if (
      request.method !== 'workspace.close' &&
      request.method !== 'workspace.detach'
    )
      entry.owner?.assertHeld(editor.root);
    const { revision, sourceDigest, document, readOnly } = editor.snapshot();
    const root = editor.root;
    const stories = () => (entry.stories ??= new StoryReader(document));
    const mcp = () =>
      (entry.mcp ??= bindWorkspaceMcp(editor, { canWrite: () => !entry.turn }));
    const view = (data: unknown) => ({
      sessionId,
      revision,
      sourceDigest,
      data: json(data),
    });
    const getAgent = () => {
      if (!options.agent) throw Error('AI_NOT_CONFIGURED');
      return (entry.agent ??= createWorkspaceAgent(
        editor,
        {
          ...options.agent,
          ...(options.automated && {
            sessionDirectory: workspaceAgentSessionDirectory(root),
          }),
        },
        (id, data) =>
          emit(
            entry,
            editor.state().revision,
            id ? 'progress' : 'agentState',
            data,
            id || undefined,
          ),
        (ticket) =>
          emit(entry, ticket.revision, 'approval', ticket, ticket.taskId),
      ));
    };
    const requireSaved = async () => {
      const state = await editor.flush();
      if ((await workspaceFingerprint(root)) !== state.sourceDigest)
        throw new EditorError('SOURCE_CHANGED', revision);
      return state.sourceDigest;
    };
    if ('revision' in request.params && request.params.revision !== revision)
      throw new EditorError('REVISION_CONFLICT', revision);
    if (
      readOnly &&
      (request.method === 'acceptance.run' ||
        request.method.startsWith('debug.'))
    )
      throw Error('READ_ONLY');
    if (
      entry.turn &&
      'operationId' in request.params &&
      !request.method.startsWith('agent.') &&
      request.method !== 'approval.resolve'
    )
      throw Error('TURN_BUSY');
    switch (request.method) {
      case 'agent.start':
      case 'agent.reply':
      case 'approval.resolve': {
        if (readOnly) throw Error('READ_ONLY');
        const { operationId, taskId, expectedRevision } = request.params;
        if (editor.hasOperation(operationId))
          throw Error('OPERATION_ID_REUSED');
        const key = compactCanonicalJson([request.method, request.params]);
        const previous = entry.exports.get(operationId);
        if (previous) {
          if (previous.key !== key) throw Error('OPERATION_ID_REUSED');
          return previous.receipt;
        }
        if (entry.exports.size >= 10000) throw Error('SESSION_OPERATION_LIMIT');
        if (request.method === 'approval.resolve') {
          if (
            !entry.agent ||
            entry.turn !== taskId ||
            entry.tasks.get(taskId)?.controller.signal.aborted
          )
            throw Error('APPROVAL_EXPIRED');
          entry.agent.resolve(
            request.params.approvalId,
            taskId,
            expectedRevision,
            request.params.allow,
          );
        } else {
          if (revision !== expectedRevision)
            throw new EditorError('REVISION_CONFLICT', revision);
          if (entry.turn) throw Error('TURN_BUSY');
          const { focus } = request.params;
          const retryOf =
            request.method === 'agent.start'
              ? request.params.retryOfTurnId
              : undefined;
          const controlled =
            focus &&
            (('readOnly' in focus && focus.readOnly) ||
              (focus.kind === 'canvas' &&
                (focus.reviewRequest || focus.storyReviewFocus)));
          const prompt =
            request.method === 'agent.start'
              ? request.params.prompt
              : request.params.message;
          if (retryOf) {
            const original = entry.seen.get(retryOf);
            if (
              !original ||
              original.prompt !== prompt ||
              !equalJsonData(original.focus, focus)
            )
              throw Error('INVALID_AGENT_RETRY');
          }
          const agent = getAgent();
          start(
            entry,
            taskId,
            signal,
            async (signal) => {
              const result = await agent.run(
                taskId,
                prompt,
                signal,
                focus,
                retryOf,
              );
              if (
                result.followUps &&
                (!options.acceptsFollowUps?.() ||
                  result.revision !== expectedRevision)
              )
                delete result.followUps;
              return result;
            },
            controlled ? null : { focus, prompt },
          );
          entry.turn = taskId;
        }
        const receipt = {
          sessionId,
          operationId,
          revision,
          data: { taskId, accepted: true },
        };
        entry.exports.set(operationId, { key, receipt });
        return receipt;
      }
      case 'agent.reviewDiscard':
        entry.agent?.discardReviewPreview(request.params.previewId);
        return view({});
      case 'agent.cancel':
      case 'task.cancel': {
        const { taskId } = request.params;
        const task = entry.tasks.get(taskId);
        if (
          !task ||
          task.controller.signal.aborted ||
          (entry.turn === taskId
            ? !entry.agent?.canCancelTurn(taskId)
            : request.method === 'agent.cancel')
        )
          return { sessionId, taskId, accepted: false };
        task.controller.abort();
        return { sessionId, taskId, accepted: true };
      }

      case 'workspace.status':
        return view({
          persistence: editor.status(),
          artifacts: entry.automation?.status(),
          seq: entry.seq,
        });
      case 'workspace.settings':
        return view(
          await settings.readWorkspaceSettings(root, (p) => p === root),
        );
      case 'sensors.run': {
        if (entry.turn) throw Error('TURN_BUSY');
        return view({
          report: (await getAgent().runSensors(request.params.scope)).report,
        });
      }
      case 'sensors.latest':
        return view({ report: entry.agent?.latestReport() ?? null });
      case 'agent.state':
        return view(getAgent().state());
      case 'agent.warm':
        if (readOnly) throw Error('READ_ONLY');
        return view(entry.turn ? getAgent().state() : await getAgent().warm());
      case 'agent.reset':
        if (readOnly || entry.turn) throw Error('TURN_BUSY');
        await entry.agent?.close();
        entry.agent = undefined;
        return view({});
      case 'agent.configure':
        if (readOnly) throw Error('READ_ONLY');
        if (entry.turn)
          return view({
            success: false,
            error: '当前对话尚未结束，请结束后再切换模型或配置。',
            state: getAgent().state(),
          });
        return view(
          await getAgent().configure(
            request.params.configId,
            request.params.value,
          ),
        );
      case 'agent.selection': {
        const selection = request.params.selection as ModelSelection;
        mcp().setCanvasSelection(selection);
        getAgent().setCanvasSelection(selection);
        return view({});
      }
      case 'mcp.read': {
        const message = request.params.request as EvidenceMcpAppRequest;
        if (message.method === 'commit_model_operator')
          throw Error('INVALID_PARAMS');
        return view({ value: await mcp().handle(sessionId, message) });
      }
      case 'workspace.snapshot':
        return view({
          ...editor.snapshot(),
          ...(options.automated && {
            flows: stories().index.flows,
          }),
          root,
          draft: isDraft(root, options.drafts),
          seq: entry.seq,
        });
      case 'workspace.flush':
        return editor.flush(true);
      case 'workspace.detach':
      case 'workspace.close': {
        const detach = request.method === 'workspace.detach';
        if (detach && !options.automated) throw Error('METHOD_NOT_FOUND');
        if (entry.clients > 1) {
          if (!request.params.discard) await editor.verifySaved();
          entry.clients--;
        } else await close(entry, request.params.discard, detach);
        return {};
      }
      case 'events.resume': {
        const { after } = request.params;
        const snapshotRequired =
          after > entry.seq || after < entry.seq - entry.events.length;
        return {
          seq: entry.seq,
          snapshotRequired,
          events: snapshotRequired
            ? []
            : entry.events.filter((e) => e.params.seq > after),
        };
      }
      case 'story.syncReads':
      case 'model.apply':
      case 'model.undo':
      case 'model.redo':
      case 'assumption.resolve':
      case 'checkpoint.create':
      case 'checkpoint.restore':
        if (entry.exports.has(request.params.operationId))
          throw Error('OPERATION_ID_REUSED');
        return editor.edit(request);
      case 'model.inspect':
        return view(inspectModel(root, document));
      case 'model.compile':
        return view({ document: projectModel(document, 'compile') });
      case 'model.lineage':
        return view({ document: projectModel(document, 'lineage') });
      case 'check.run': {
        const { report, valid, pendingAssumptions } = checkModel(
          document,
          request.params.scope,
          request.params.strict,
        );
        return view({ ...report, valid, pendingAssumptions });
      }
      case 'story.compare': {
        const { flowId, variantId, checkpointId } = request.params;
        const project = (doc: typeof document, targetFlowId: string) =>
          projectModelStories(doc, { targetFlowId }).selected?.projection;
        if (checkpointId) {
          const cp = editor
            .snapshot()
            .checkpoints.find((c) => c.turnId === checkpointId);
          if (!cp) throw Error('CHECKPOINT_NOT_FOUND');
          return view({
            before: project(cp.beforeDocument, flowId),
            after: project(cp.afterDocument, flowId),
          });
        }
        if (!variantId) throw Error('INVALID_PARAMS');
        return view({
          before: project(document, flowId),
          after: project(document, variantId),
        });
      }
      case 'story.reviewChanges': {
        const { baseline } = request.params;
        let baselineDocument;
        if (baseline.kind === 'opening') baselineDocument = entry.baseline;
        if (baseline.kind === 'checkpoint') {
          const checkpoint = editor
            .snapshot()
            .checkpoints.find((item) => item.turnId === baseline.checkpointId);
          if (!checkpoint) throw Error('CHECKPOINT_NOT_FOUND');
          baselineDocument =
            baseline.position === 'before'
              ? checkpoint.beforeDocument
              : checkpoint.afterDocument;
        }
        const result = await reviewStoryChanges(
          root,
          document,
          baselineDocument,
        );
        signal?.throwIfAborted();
        if (editor.state().revision !== revision)
          throw new EditorError('REVISION_CONFLICT', editor.state().revision);
        return view(result);
      }
      case 'story.deleteImpact':
        return view(
          analyzeStoryDeleteImpact(
            document,
            request.params.storyId,
            request.params,
          ),
        );
      case 'story.step': {
        const { flowId, stepRef } = request.params;
        return view(stories().step(flowId, stepRef));
      }
      case 'story.read':
        return view(stories().read(request.params.flowId));
      case 'story.simulate': {
        const { flowId, changes } = request.params;
        const { stepRef, triggerId } = changes;
        if (
          typeof stepRef !== 'string' ||
          (triggerId !== undefined && typeof triggerId !== 'string')
        )
          throw Error('INVALID_PARAMS');
        return view(simulateStory(root, document, flowId, stepRef, triggerId));
      }
      case 'story.counterexamples':
        return view({ cases: listBusinessCounterexamples(root) });
      case 'story.saveCounterexample':
        if (readOnly) throw Error('READ_ONLY');
        return view(
          await saveBusinessCounterexample(root, stories(), request.params),
        );
      case 'story.runCounterexamples':
        return view({
          results: runBusinessCounterexamples(
            root,
            stories(),
            request.params.id,
          ),
        });
      case 'journey.run':
        return view(runJourney(root, document, request.params.flowId));
      case 'delivery.preview': {
        // Rendering a large publication can block the event loop long enough
        // to starve the preview's native comparator pipes and timeout.
        try {
          const result = await entry.previews.request(
            {
              rootPath: root,
              revision,
              document,
              baseDocument: entry.baseline,
            },
            stories().index,
          );
          signal?.throwIfAborted();
          return view(result);
        } finally {
          // A failed comparison must not suppress publication of a saved model.
          entry.automation?.startInitial();
        }
      }
      case 'delivery.context': {
        const { target, audience } = request.params;
        const snapshot = editor.implementationSnapshot(document);
        return view(
          await queryWorkspaceImplementation(
            root,
            snapshot.document,
            { target, audience },
            snapshot.sourcePaths,
          ),
        );
      }
      case 'delivery.diff':
        await requireSaved();
        return {
          ...view(await reviewRemovals(root)),
          sourceDigest: editor.state().sourceDigest,
        };
      case 'delivery.verify': {
        const digest = await requireSaved();
        const result = await planAndDeliver(
          root,
          { verify: true },
          () => editor.state().revision === revision,
          digest,
          entry.owner?.publication,
        );
        return {
          ...view(deliveryVerification(result, request.params.strict).data),
          sourceDigest: digest,
        };
      }
      case 'workspace.regenerate':
      case 'mcp.write':
      case 'workspace.configure':
      case 'workspace.saveCopy':
      case 'workspace.saveDraft':
      case 'delivery.export': {
        const { operationId, expectedRevision } = request.params;
        if (readOnly) throw Error('READ_ONLY');
        if (editor.hasOperation(operationId))
          throw Error('OPERATION_ID_REUSED');
        const key = compactCanonicalJson([request.method, request.params]);
        const prior = entry.exports.get(operationId);
        if (prior) {
          if (prior.key !== key) throw Error('OPERATION_ID_REUSED');
          return prior.receipt;
        }
        if (expectedRevision !== revision)
          throw new EditorError('REVISION_CONFLICT', revision);
        if (entry.exports.size >= 10000) throw Error('SESSION_OPERATION_LIMIT');
        if (request.method === 'workspace.saveCopy') {
          const saved = await createWorkspace(
            request.params.destination,
            document,
            {
              githubWorkflows: false,
              businessCounterexamples: listBusinessCounterexamples(root),
            },
          );
          const receipt = {
            sessionId,
            operationId,
            revision,
            data: { root: saved.root },
          };
          entry.exports.set(operationId, { key, receipt });
          return receipt;
        }
        const digest = await requireSaved();
        if (editor.state().revision !== revision)
          throw new EditorError('REVISION_CONFLICT', editor.state().revision);
        if (
          request.method === 'workspace.configure' ||
          request.method === 'mcp.write' ||
          request.method === 'workspace.regenerate'
        ) {
          let data: unknown = {};
          if (request.method === 'mcp.write')
            data = await mcp().handle(sessionId, {
              method: 'commit_model_operator',
              request: request.params.request as unknown as McpPatchInput,
              operationId: request.params.mcpOperationId,
              trackOperation: request.params.trackOperation,
            });
          else {
            if (request.method === 'workspace.configure') {
              data = (
                await settings.updateWorkspaceSettings(
                  {
                    rootPath: root,
                    expectedRevision: request.params.configRevision,
                    config: request.params.config,
                  },
                  (p) => p === root,
                )
              ).snapshot;
              entry.previews.invalidate();
            }
            entry.automation?.schedule();
          }
          const receipt = {
            sessionId,
            operationId,
            revision: editor.state().revision,
            data,
          };
          entry.exports.set(operationId, { key, receipt });
          return receipt;
        }
        if (request.method === 'workspace.saveDraft') {
          if (!isDraft(root, options.drafts)) throw Error('NOT_DRAFT');
          const saved = await createWorkspace(
            request.params.destination,
            document,
            {
              githubWorkflows: false,
              businessCounterexamples: listBusinessCounterexamples(root),
            },
          );
          const receipt = {
            sessionId,
            operationId,
            revision,
            data: { root: saved.root },
          };
          entry.exports.set(operationId, { key, receipt });
          return receipt;
        }
        const { confirmRemoval } = request.params;
        const { plan } = await planAndDeliver(
          root,
          { removal: confirmRemoval ? { confirm: confirmRemoval } : undefined },
          () => editor.state().revision === revision,
          digest,
          entry.owner?.publication,
        );
        const receipt = {
          sessionId,
          operationId,
          revision,
          data: { stats: plan.stats },
        };
        entry.exports.set(operationId, { key, receipt });
        emit(entry, revision, 'delivered');
        return receipt;
      }
      case 'acceptance.run': {
        const sourceDigest = await requireSaved();
        const isCurrent = () => {
          const state = editor.state();
          return (
            sessions.get(sessionId) === entry &&
            state.revision === revision &&
            state.persistedRevision === revision &&
            state.sourceDigest === sourceDigest
          );
        };
        if (!isCurrent())
          throw new EditorError('REVISION_CONFLICT', editor.state().revision);
        const { taskId, target, scope, asOf } = request.params;
        return start(entry, taskId, signal, (signal) =>
          acceptWorkspace(root, {
            signal,
            scope,
            asOf,
            targetUrl: target,
            binding: {
              sourceDigest,
              isCurrent,
              publication: entry.owner?.publication,
            },
          }),
        );
      }
      case 'debug.start': {
        const { chainId, flowId, target } = request.params;
        if (entry.chains.has(chainId) || entry.chains.size >= 8)
          throw Error('CHAIN_LIMIT');
        const controller = new AbortController();
        const chainSignal = signal
          ? AbortSignal.any([signal, controller.signal])
          : controller.signal;
        const session = await startChainDebug(
          { rootPath: root, document, id: chainId, flowId, target },
          chainSignal,
          options.resolveProfiles,
        );
        if (chainSignal.aborted) {
          await session.close();
          chainSignal.throwIfAborted();
        }
        entry.chains.set(chainId, { session, controller, revision });
        return view(session.snapshot());
      }
      case 'debug.stop':
        await stopChain(entry, request.params.chainId);
        return view({});
      case 'debug.reset':
      case 'debug.invoke': {
        const { chainId } = request.params;
        const chain = entry.chains.get(chainId);
        if (!chain || chain.revision !== revision) throw Error('CHAIN_EXPIRED');
        if (request.method === 'debug.reset')
          return view(await chain.session.reset());
        const { taskId, stepRef, roleRef, caseId, prerequisite } =
          request.params;
        return start(entry, taskId, signal, async (signal) => {
          const result = await chain.session.invoke(
            {
              stepRef,
              roleRef,
              caseId,
              prerequisite,
            },
            signal,
          );
          if (
            entry.chains.get(chainId) !== chain ||
            editor.state().revision !== revision
          )
            throw Error('CHAIN_EXPIRED');
          return result;
        });
      }
      case 'debug.run': {
        const { taskId, flowId, target } = request.params;
        return start(entry, taskId, signal, async (signal) => {
          const chain = await startChainDebug(
            {
              rootPath: root,
              document,
              id: randomUUID(),
              flowId,
              target: target
                ? { mode: 'backend', baseUrl: target }
                : { mode: 'stub' },
            },
            signal,
            options.resolveProfiles,
          );
          try {
            return { snapshot: chain.snapshot() };
          } finally {
            await chain.close();
          }
        });
      }
      default:
        throw Error('METHOD_NOT_FOUND');
    }
  }
  return {
    handle,
    shutdown(discard = false) {
      // Shutdown callers share one barrier. If saving fails, the caller with
      // a live transport can still save a copy, retry, or explicitly discard.
      return (stopping ??= requests
        .drain()
        .then(async () => {
          const results = await Promise.allSettled([
            ...Array.from(sessions.values(), (entry) => close(entry, discard)),
            detached.drain(),
          ]);
          for (const result of results)
            if (result.status === 'rejected') throw result.reason;
        })
        .catch((error) => {
          stopping = undefined;
          throw error;
        }));
    },
  };
}
