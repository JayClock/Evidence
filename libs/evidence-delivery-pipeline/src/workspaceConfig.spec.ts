import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  DEFAULT_WORKSPACE_CONFIG,
  workspacePaths,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { expect, it } from 'vitest';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';

it('uses only v2 config and explicit flags, ignoring published artifacts', async () => {
  const workspace = workspacePaths(
    await mkdtemp(path.join(tmpdir(), 'evidence-effective-')),
  );
  try {
    await mkdir(workspace.release, { recursive: true });
    await writeFile(
      path.join(workspace.release, 'openapi.json'),
      '{"components":{"schemas":{"HALFormsTemplates":{}}}}',
    );
    await mkdir(workspace.acceptance, { recursive: true });
    await writeFile(path.join(workspace.acceptance, 'suite.json'), '{}');
    expect(readWorkspaceDeliverableInputs(workspace).effectiveConfig).toEqual(
      DEFAULT_WORKSPACE_CONFIG,
    );
    await writeWorkspaceConfig(workspace.root, {
      version: 2,
      delivery: { bruno: false, pagination: { style: 'cursor' } },
      acceptance: { asyncPoll: { maxAttempts: 12 } },
    });
    const { effectiveConfig } = readWorkspaceDeliverableInputs(workspace, {
      overrides: { hypermediaFormat: 'hal-forms' },
    });
    expect(effectiveConfig.delivery).toMatchObject({
      bruno: false,
      hypermediaFormat: 'hal-forms',
      pagination: { style: 'cursor', defaultPageSize: 20 },
    });
    expect(effectiveConfig.acceptance.asyncPoll).toEqual({
      maxAttempts: 12,
      intervalMs: 250,
    });
  } finally {
    await rm(workspace.root, { recursive: true, force: true });
  }
});
