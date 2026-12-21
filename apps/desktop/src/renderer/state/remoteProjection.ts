import {
  createEditorProjection,
  type EditorClient,
  type EditorSnapshot,
  type EditorPort,
} from '@evidence/model-session/view';
import { isDomainModelDocumentShape } from '@evidence/schema';
import type { workspaceBridge } from '../../workspaceBridge';

export function remoteProjection(
  handle: string,
  initial: EditorSnapshot,
  bridge: Pick<ReturnType<typeof workspaceBridge>, 'request'>,
) {
  let baselineDocument = initial.document;
  const port: EditorPort = {
    async snapshot() {
      const response = (await bridge.request(handle, 'workspace.snapshot')) as {
        sessionId: string;
        revision: number;
        data: EditorSnapshot;
      };
      if (
        response.sessionId !== handle ||
        response.revision !== response.data.revision ||
        !isDomainModelDocumentShape(response.data.document)
      )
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
        receipt.sessionId !== handle ||
        receipt.operationId !== operationId ||
        receipt.revision < expectedRevision
      )
        throw Error('INVALID_RECEIPT');
      return receipt;
    },
  };
  const projection = createEditorProjection(initial, port);
  const client: EditorClient = {
    ...projection.view,
    revision: () => projection.state().revision,
    async deleteImpact(storyId, options) {
      const revision = projection.state().revision;
      const current = handle;
      const response = (await bridge.request(handle, 'story.deleteImpact', {
        storyId,
        revision,
        ...options,
      })) as {
        revision: number;
        data: Awaited<ReturnType<EditorClient['deleteImpact']>>;
      };
      if (
        response.revision !== revision ||
        projection.state().revision !== revision ||
        current !== handle
      )
        throw Error('REVISION_CONFLICT');
      return response.data;
    },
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
      return handle;
    },
    get baselineDocument() {
      return baselineDocument;
    },
    rebind(nextHandle: string, snapshot: EditorSnapshot) {
      if (
        nextHandle === handle ||
        !isDomainModelDocumentShape(snapshot.document)
      )
        throw Error('INVALID_SNAPSHOT');
      handle = nextHandle;
      baselineDocument = snapshot.document;
      projection.replaceBinding(snapshot);
    },
  };
}
