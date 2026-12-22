import {
  createEditorProjection,
  type EditorClient,
  type EditorSnapshot,
  type EditorPort,
} from '@evidence/model-session/view';
import { isDomainModelDocumentShape } from '@evidence/schema';
import type { workspaceBridge } from '../../workspaceBridge';

const isCounter = (value: number) => Number.isSafeInteger(value) && value >= 0;

export function validateEditorSnapshot(
  handle: string,
  snapshot: EditorSnapshot,
): void {
  if (
    !snapshot ||
    !isCounter(snapshot.revision) ||
    !isCounter(snapshot.seq) ||
    !isCounter(snapshot.persistedRevision) ||
    snapshot.persistedRevision > snapshot.revision ||
    typeof snapshot.sourceDigest !== 'string' ||
    !snapshot.sourceDigest.trim() ||
    (snapshot.sessionId !== undefined && snapshot.sessionId !== handle) ||
    !isDomainModelDocumentShape(snapshot.document) ||
    typeof snapshot.canUndo !== 'boolean' ||
    typeof snapshot.canRedo !== 'boolean' ||
    !Array.isArray(snapshot.checkpoints) ||
    snapshot.checkpoints.some(
      (checkpoint) => !checkpoint || typeof checkpoint !== 'object',
    )
  )
    throw Error('INVALID_SNAPSHOT');
}

export function remoteProjection(
  handle: string,
  initial: EditorSnapshot,
  bridge: Pick<ReturnType<typeof workspaceBridge>, 'request'>,
) {
  validateEditorSnapshot(handle, initial);
  type Port = EditorPort & {
    handle: string;
    baselineDocument: EditorSnapshot['document'];
  };
  const createPort = (
    handle: string,
    baselineDocument: Port['baselineDocument'],
  ): Port => ({
    handle,
    baselineDocument,
    async snapshot() {
      const response = (await bridge.request(handle, 'workspace.snapshot')) as {
        sessionId: string;
        revision: number;
        data: EditorSnapshot;
      };
      if (response?.sessionId !== handle) throw Error('INVALID_SNAPSHOT');
      validateEditorSnapshot(handle, response.data);
      if (response.revision !== response.data.revision)
        throw Error('INVALID_SNAPSHOT');
      return response.data;
    },
    async submit(intent, expectedRevision, operationId) {
      const { method } = intent;
      const fields =
        method === 'model.apply'
          ? intent.command
          : method === 'checkpoint.restore'
            ? { checkpointId: intent.checkpointId, position: intent.position }
            : {};
      const receipt = (await bridge.request(handle, method, {
        ...fields,
        operationId,
        expectedRevision,
      })) as { sessionId: string; operationId: string; revision: number };
      if (
        receipt?.sessionId !== handle ||
        receipt.operationId !== operationId ||
        !isCounter(receipt.revision) ||
        receipt.revision < expectedRevision
      )
        throw Error('INVALID_RECEIPT');
      return receipt;
    },
  });
  const { boundPort, replaceBinding, readAtRevision, ...projection } =
    createEditorProjection(initial, createPort(handle, initial.document));
  const client: EditorClient = {
    ...projection.view,
    revision: () => projection.state().revision,
    deleteImpact: (storyId, options) =>
      readAtRevision(async ({ handle }, revision) => {
        const response = (await bridge.request(handle, 'story.deleteImpact', {
          storyId,
          revision,
          ...options,
        })) as {
          sessionId?: string;
          revision: number;
          data: Awaited<ReturnType<EditorClient['deleteImpact']>>;
        };
        if (
          response.revision !== revision ||
          (response.sessionId !== undefined && response.sessionId !== handle)
        )
          throw Error('REVISION_CONFLICT');
        return response.data;
      }),
    requestEdit: (command, options) =>
      projection.submit(
        { method: 'model.apply', command },
        options?.expectedRevision,
      ),
    undo: () => projection.submit({ method: 'model.undo' }),
    redo: () => projection.submit({ method: 'model.redo' }),
    restoreCheckpoint: (checkpointId, position = 'before') =>
      projection.submit({
        method: 'checkpoint.restore',
        checkpointId,
        position,
      }),
  };
  return {
    ...projection,
    client,
    get handle() {
      return boundPort().handle;
    },
    get baselineDocument() {
      return boundPort().baselineDocument;
    },
    rebind(nextHandle: string, snapshot: EditorSnapshot) {
      if (nextHandle === boundPort().handle) throw Error('INVALID_SNAPSHOT');
      validateEditorSnapshot(nextHandle, snapshot);
      replaceBinding(snapshot, createPort(nextHandle, snapshot.document));
    },
  };
}
