import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  checkModel,
  readCommandModel,
  deriveWorkspace,
  inspectModel,
  projectModel,
} from './queries.js';
import { createWorkspace } from './workspaces.js';
import { withWorkspaceLease } from './lease.js';
it('permits stable reads while refusing concurrent derived file writes', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'p6-inspect-'));
  try {
    await createWorkspace(root, createEmptyDomainModel({ name: 'Example' }));
    const model = await readCommandModel(root);
    await withWorkspaceLease([root], async () => {
      expect(inspectModel(root, await readCommandModel(root)).modelName).toBe(
        'Example',
      );
      expect(checkModel(model).report.valid).toBe(true);
      await expect(deriveWorkspace(root, 'compile', false)).rejects.toThrow(
        'WORKSPACE_BUSY',
      );
    });
    for (const kind of ['compile', 'lineage'] as const) {
      const file = await deriveWorkspace(root, kind, true);
      expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(
        JSON.parse(JSON.stringify(projectModel(model, kind))),
      );
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
