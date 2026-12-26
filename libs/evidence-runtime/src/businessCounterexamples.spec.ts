import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assert, expect, it } from 'vitest';
import { readModelDirectory } from '@evidence/model-io';
import {
  parseRequest,
  parseResult,
  state,
  type Method,
} from '@evidence/protocol';
import type { RuleAST } from '@evidence/schema';
import {
  listBusinessCounterexamples,
  runBusinessCounterexamples,
  saveBusinessCounterexample,
} from './businessCounterexamples.js';
import { StoryReader } from './storyService.js';
import { createRuntimeHost } from './host.js';
import { createWorkspace } from './workspaces.js';

const fixture = resolve(
  import.meta.dirname,
  '../../evidence-model-core/tests/fixtures/models/shared-evidence-performance',
);
const flowId = 'credit-quarter-and-year-once';
const ruleId = 'rule.request.annual-target-completed';

it('loads saved cases from a project copy and rejects a stale replay revision', async () => {
  const root = await mkdtemp(join(tmpdir(), 'business-regression-rpc-'));
  const host = createRuntimeHost(() => undefined);
  const call = async (method: Method, params: unknown) => {
    const request = parseRequest(method, params);
    return parseResult(await host.handle(request), request);
  };
  try {
    const source = join(root, 'source');
    const destination = join(root, 'copy');
    await mkdir(destination);
    const { document } = await readModelDirectory(fixture);
    await createWorkspace(source, document, {
      createDirectory: true,
      githubWorkflows: false,
    });
    const { sessionId, revision } = state.parse(
      await call('workspace.open', { root: source }),
    );
    expect(
      await call('story.counterexamples', { sessionId, revision }),
    ).toMatchObject({ data: { cases: [] } });
    const stepRef = `${flowId}#step-2`;
    const reader = new StoryReader(document);
    const trigger = reader
      .step(flowId, stepRef)
      .triggers.find(({ category }) => category === 'missing_confirmation');
    assert(trigger);
    const expected = { kind: 'rule', ruleId, value: false };
    const saved = await call('story.saveCounterexample', {
      sessionId,
      revision,
      flowId,
      stepRef,
      triggerId: trigger.id,
      name: '复制年度反例',
      expected,
    });
    expect(saved).toMatchObject({ data: { expected } });
    await call('workspace.saveCopy', {
      sessionId,
      expectedRevision: revision,
      destination,
      operationId: 'copy-counterexamples',
    });
    const copy = state.parse(
      await call('workspace.open', { root: destination, readOnly: true }),
    );
    const query = { sessionId: copy.sessionId, revision: copy.revision };
    expect(await call('story.counterexamples', query)).toMatchObject({
      data: { cases: [{ expected }] },
    });
    expect(await call('story.runCounterexamples', query)).toMatchObject({
      data: { results: [{ verdict: 'matched', actual: expected }] },
    });
    await expect(
      call('story.runCounterexamples', {
        sessionId: copy.sessionId,
        revision: copy.revision + 1,
      }),
    ).rejects.toThrow('REVISION_CONFLICT');
  } finally {
    await host.shutdown(true);
    await rm(root, { recursive: true, force: true });
  }
});

it('persists an exact What-If input independently of the expected value and reruns it on the current rule', async () => {
  const root = await mkdtemp(join(tmpdir(), 'business-regression-'));
  try {
    await mkdir(join(root, '.evidence'));
    const { document, issues } = await readModelDirectory(fixture);
    expect(issues).toEqual([]);
    const reader = new StoryReader(document);
    const step = reader.index.flows
      .find((flow) => flow.flowId === flowId)
      ?.steps.find(({ stepId }) => stepId === 'step-2');
    assert(step);
    const trigger = reader
      .step(flowId, step.ref)
      .triggers.find(({ category }) => category === 'missing_confirmation');
    assert(trigger);
    const draft = {
      flowId,
      stepRef: step.ref,
      triggerId: trigger.id,
      name: '到期未收到年度结算凭证',
      expected: { kind: 'rule', ruleId, value: false } as const,
    };
    const saved = await saveBusinessCounterexample(root, reader, draft);
    expect(listBusinessCounterexamples(root)).toEqual([saved]);
    expect(saved).toMatchObject({
      source: { kind: 'what_if', flowId, stepRef: step.ref },
      input: { asOf: '2027-01-03T09:00:00.000Z' },
      expected: draft.expected,
    });
    expect(await saveBusinessCounterexample(root, reader, draft)).toEqual(
      saved,
    );
    expect(runBusinessCounterexamples(root, reader)).toEqual([
      { id: saved.id, verdict: 'matched', actual: draft.expected },
    ]);

    const current = structuredClone(document);
    const rule = current.rules.find(({ id }) => id === ruleId);
    assert(rule);
    rule.expression = 'true';
    expect(
      runBusinessCounterexamples(root, new StoryReader(current), saved.id),
    ).toEqual([
      {
        id: saved.id,
        verdict: 'mismatch',
        actual: { ...draft.expected, value: true },
      },
    ]);
    current.rules = current.rules.filter(({ id }) => id !== ruleId);
    expect(
      runBusinessCounterexamples(root, new StoryReader(current), saved.id),
    ).toEqual([
      {
        id: saved.id,
        verdict: 'execution_failed',
        stage: 'rule',
        message: `当前模型未执行规则「${ruleId}」。`,
      },
    ]);
    expect(listBusinessCounterexamples(root)).toEqual([saved]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('counts a modeled refusal as a match and a throwing rule as an execution failure', async () => {
  const root = await mkdtemp(join(tmpdir(), 'business-regression-'));
  try {
    await mkdir(join(root, '.evidence'));
    const { document } = await readModelDirectory(fixture);
    const initial = new StoryReader(document);
    const flow = initial.index.flows.find((flow) => flow.flowId === flowId);
    const request = flow?.steps.find(({ stepId }) => stepId === 'step-2');
    const receipt = flow?.steps.find(({ stepId }) => stepId === 'step-4');
    assert(request && receipt);
    const entity = initial.index.graph.getEntity(receipt.entityId);
    assert(entity?.category === 'evidence' && entity.contextRef);
    for (const field of entity.attributes ?? []) {
      if (['booking_ref', 'amount_minor', 'request_ids'].includes(field.name))
        field.required = false;
    }
    const guard = {
      type: 'rule',
      id: 'rule.reject-receipt',
      kind: 'eligibility',
      label: '收件资格',
      description: '此确认不符合收件资格',
      contextRef: entity.contextRef,
      trigger: { event: 'before_emit', subjectRef: receipt.entityId },
      bindings: {},
      expression: 'false',
      resultType: 'bool',
    } satisfies RuleAST;
    document.rules.push(guard);
    const reader = new StoryReader(document);
    const trigger = reader
      .step(flowId, request.ref)
      .triggers.find(({ category }) => category === 'late_confirmation');
    assert(trigger);
    const expected = {
      kind: 'rejection',
      ruleId: guard.id,
      entityRef: receipt.entityId,
    } as const;
    const saved = await saveBusinessCounterexample(root, reader, {
      flowId,
      stepRef: request.ref,
      triggerId: trigger.id,
      name: '迟到确认被拒收',
      expected,
    });
    expect(runBusinessCounterexamples(root, reader)).toEqual([
      { id: saved.id, verdict: 'matched', actual: expected },
    ]);

    const broken = structuredClone(document);
    const brokenGuard = broken.rules.find(({ id }) => id === guard.id);
    assert(brokenGuard);
    brokenGuard.expression = '1 / 0 > 1';
    expect(runBusinessCounterexamples(root, new StoryReader(broken))).toEqual([
      {
        id: saved.id,
        verdict: 'execution_failed',
        stage: 'rule',
        message: expect.stringMatching(/zero|division/i),
      },
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
