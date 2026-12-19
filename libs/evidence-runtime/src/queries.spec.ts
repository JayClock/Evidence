import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { analyzeTraceability, compiledDocument } from '@evidence/model-core';
import { createProcurementModel } from '@evidence/model-core/testing';
import {
  checkModel,
  readCommandModel,
  deriveWorkspace,
  inspectModel,
} from './queries.js';
import { createWorkspace } from './workspaces.js';
import { withWorkspaceLease } from './lease.js';
it('permits stable reads while refusing concurrent derived file writes', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'p6-inspect-'));
  try {
    const fixture = createProcurementModel();
    await createWorkspace(root, fixture);
    const model = await readCommandModel(root);
    await withWorkspaceLease([root], async () => {
      expect(inspectModel(root, await readCommandModel(root)).modelName).toBe(
        fixture.manifest.name,
      );
      expect(checkModel(model).report.valid).toBe(true);
      await expect(deriveWorkspace(root, 'compile', false)).rejects.toThrow(
        'WORKSPACE_BUSY',
      );
    });
    const lineage = analyzeTraceability(model).document;
    expect(lineage.edges.length).toBeGreaterThan(0);
    for (const [kind, expected] of [
      ['compile', compiledDocument(model)],
      ['lineage', lineage],
    ] as const) {
      const file = await deriveWorkspace(root, kind, true);
      expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(
        JSON.parse(JSON.stringify(expected)),
      );
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
