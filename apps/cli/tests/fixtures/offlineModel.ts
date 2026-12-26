import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { startPiModel } from '../../../../test-fixtures/piModel.mjs';

const manifest = 'update_model_manifest';

export function startOfflineModel(root: string) {
  return startPiModel(resolve(root, '.pi-fixture'), async (request) => {
    const writes = request.toolResults.length;
    const fail = request.prompt.endsWith('fail after rename');
    const rename = /rename twice(?: and wait for cancellation)?$/.test(
      request.prompt,
    );
    const names = fail ? ['First'] : rename ? ['First', 'Second'] : [];
    if (names.length && writes) {
      // The real MCP tool must persist each edit before the next model request.
      const model = JSON.parse(
        await readFile(resolve(root, '.evidence/model/model.json'), 'utf8'),
      );
      assert.equal(model.name, names[writes - 1]);
    }
    if (writes < names.length) {
      assert(request.tools.includes(manifest));
      return { tool: { name: manifest, arguments: { name: names[writes] } } };
    }
    if (fail) return { error: 'interrupted' };
    return {
      text: '本机离线测试',
      hold: request.prompt.endsWith('wait for cancellation'),
    };
  });
}
