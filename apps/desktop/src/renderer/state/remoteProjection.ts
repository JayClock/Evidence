import {
  createEditorProjection,
  type EditorSnapshot,
  type EditorPort,
} from '@evidence/model-session';
import { isDomainModelDocumentShape } from '@evidence/schema';
import type { workspaceBridge } from '../../workspaceBridge';

export function remoteProjection(
  handle: string,
  initial: EditorSnapshot,
  bridge: Pick<ReturnType<typeof workspaceBridge>, 'request'>,
) {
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
  return createEditorProjection(initial, port);
}
