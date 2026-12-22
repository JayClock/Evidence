import { cpSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const model = path.resolve(
  import.meta.dirname,
  '../../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
);

export function copyPaymentWorkspace(root: string, strictAuth = false) {
  cpSync(model, path.join(root, '.evidence/model'), { recursive: true });
  if (strictAuth)
    writeFileSync(
      path.join(root, '.evidence/config.json'),
      JSON.stringify({
        delivery: { auth: { scheme: 'header' } },
        acceptance: { ownership: { mode: 'strict' } },
      }),
    );
}
