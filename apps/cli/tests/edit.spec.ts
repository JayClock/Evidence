import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
const binary = resolve(import.meta.dirname, '../dist/cli.js');
function call(root: string, args: string[], status = 0) {
  const r = spawnSync(process.execPath, [binary, ...args], {
    cwd: root,
    timeout: 15000,
    encoding: 'utf8',
  });
  expect(r.status, r.stderr + r.stdout.slice(0, 240)).toBe(status);
  return r.stdout.trim();
}
it('edits a new workspace from a batch and rejects stale or invalid batches without a partial save', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'cli-edit-'));
  try {
    call(root, ['init', '--name', 'Start', '--no-github']);
    const digest = call(root, ['inspect', '--digest']);
    const rename = (name: string) => ({
      operator: 'update_model_manifest',
      input: { name },
    });
    const input = resolve(root, 'input.json');
    writeFileSync(
      input,
      JSON.stringify([
        rename('采购'),
        { method: 'checkpoint.create', name: 'one' },
        rename('变更'),
        { method: 'model.undo' },
        { method: 'model.redo' },
        { method: 'checkpoint.restore', name: 'one' },
      ]),
    );
    const argv = ['model', 'apply', '--input', input, '--json'];
    const result = JSON.parse(call(root, [...argv, '--if-digest', digest]));
    expect(result.persistedRevision).toBe(5);
    expect(result.sourceDigest).not.toBe(digest);
    expect(
      JSON.parse(call(root, [...argv, '--if-digest', digest], 1)).error,
    ).toBe('SOURCE_CHANGED');
    writeFileSync(
      input,
      JSON.stringify([rename('改名'), { operator: 'missing', input: {} }]),
    );
    expect(JSON.parse(call(root, argv, 1)).passed).toBe(false);
    expect(JSON.parse(call(root, ['inspect', '--json'])).modelName).toBe(
      '采购',
    );
    expect(call(root, ['inspect', '--digest'])).toBe(result.sourceDigest);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);
it('lists and evaluates triggers from a journey without persisting a speculative branch', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'cli-simulate-'));
  try {
    cpSync(
      resolve(
        import.meta.dirname,
        '../../../libs/evidence-model-core/tests/fixtures/regression/column-subscription/.evidence/model',
      ),
      resolve(root, '.evidence/model'),
      { recursive: true },
    );
    const id = 'journey-subscribe-prepaid';
    const result = JSON.parse(call(root, ['journey', 'run', '--flow', id]));
    const step = result.flow.steps.find(
      (s: { entityKind: string; asOf?: string }) =>
        s.entityKind === 'fulfillment_request' && s.asOf,
    );
    const args = ['story', 'simulate', '--flow', id, '--step', step.ref];
    const trigger = JSON.parse(call(root, args)).triggers[0];
    expect(
      JSON.parse(call(root, [...args, '--trigger', trigger.id])).evaluation
        .trigger.id,
    ).toBe(trigger.id);
    expect(call(root, ['inspect', '--digest'])).toBe(result.sourceDigest);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);
it('records a pending business assumption and resolves it using an explicit decision', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'cli-assumption-'));
  try {
    cpSync(
      resolve(
        import.meta.dirname,
        '../../../libs/evidence-model-core/tests/fixtures/regression/column-subscription/.evidence/model',
      ),
      resolve(root, '.evidence/model'),
      { recursive: true },
    );
    const input = resolve(root, 'ops.json');
    const assumption = {
      type: 'assumption',
      id: 'payment-choice',
      impact: 'high',
      status: 'ai_assumed',
      category: 'pricing_and_derivation',
      summary: '现付不计折扣',
      rationale: '折扣条件尚待确认',
      currentChoice: '不计折扣',
      alternatives: [{ id: 'discount', label: '折扣', businessEffect: '少收' }],
      targetRefs: [{ storyId: 'subscribe-core' }],
    };
    writeFileSync(
      input,
      JSON.stringify({
        operator: 'record_assumptions',
        input: { assumptions: [assumption] },
      }),
    );
    call(root, ['model', 'apply', '--input', input]);
    expect(
      JSON.parse(call(root, ['check', '--json', '--strict'], 1))
        .pendingAssumptions,
    ).toContainEqual(expect.objectContaining({ id: assumption.id }));
    writeFileSync(
      input,
      JSON.stringify({
        resolutions: [{ id: assumption.id, action: 'confirm' }],
      }),
    );
    call(root, ['assumption', 'resolve', '--input', input]);
    expect(
      JSON.parse(call(root, ['check', '--json'])).pendingAssumptions,
    ).not.toContainEqual(expect.objectContaining({ id: assumption.id }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);
