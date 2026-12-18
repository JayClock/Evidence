import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  createEmptyDomainModel,
  isFulfillmentRequest,
  isFulfillmentConfirmation,
} from '@evidence/schema';
import { expect, it } from 'vitest';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import { draftDependencyFindings } from './draftDependencies.js';

type Event = EvidenceMetadata['toolCalls'][number];
const writeTools = [
  'grow_contract',
  'grow_fulfillment',
  'upsert_entities',
  'upsert_stories',
  'trace_evidence',
];
function sample() {
  const finalDocument = createProcurementModel();
  const story = createPaymentStory();
  finalDocument.stories = [story];
  const requests = finalDocument.entities.filter(isFulfillmentRequest);
  const confirmations = finalDocument.entities.filter(
    isFulfillmentConfirmation,
  );
  const roots = finalDocument.entities.filter(
    (e) => !isFulfillmentRequest(e) && !isFulfillmentConfirmation(e),
  );
  const toolCalls: Event[] = [];
  let nextCall = 0;
  function call(
    name: string,
    rawOutput: unknown,
    status: 'completed' | 'failed' = 'completed',
  ) {
    const toolCallId = 'call-' + nextCall++;
    toolCalls.push(
      {
        sessionUpdate: 'tool_call',
        toolCallId,
        name,
        title: name,
        status: 'in_progress',
      },
      {
        sessionUpdate: 'tool_call_update',
        toolCallId,
        name,
        status,
        rawOutput,
      },
    );
  }
  let revision = 0;
  function save(
    name: string,
    entities: { id: string }[] = [],
    ids: string[] = [],
    overrides: Record<string, unknown> = {},
  ) {
    call(
      name,
      JSON.stringify({
        revision: ++revision,
        appliedCommands: [name],
        createdEntities: entities.map(({ id }) => ({ id })),
        createdIds: [...entities.map((e) => e.id), ...ids],
        success: true,
        undoable: true,
        saveStatus: 'saved',
        ...overrides,
      }),
    );
  }
  const findings = () =>
    draftDependencyFindings({
      beforeDocument: createEmptyDomainModel(),
      finalDocument,
      toolCalls,
      writeTools,
    });
  const finish = () => save('upsert_stories', [], [story.id]);
  return {
    call,
    save,
    roots,
    requests,
    confirmations,
    findings,
    finish,
    toolCalls,
    finalDocument,
  };
}

it('accepts a revised story, repeated evidence work and extra reads without prescribing tool names', () => {
  const s = sample();
  s.call('grow_contract', '算子提交被拒绝：missing field', 'failed');
  s.save('grow_contract', s.roots);
  s.call('inspect_context_map', {});
  s.save('grow_fulfillment', [...s.requests, ...s.confirmations]);
  s.save('trace_evidence');
  s.finish();
  s.save('trace_evidence');
  s.save('upsert_stories');
  expect(s.findings()).toEqual([]);
});

it('accepts separate saves of request and confirmation with no trace operator', () => {
  const s = sample();
  s.save('grow_contract', s.roots);
  s.save('upsert_entities', s.requests);
  s.save('upsert_entities', s.confirmations);
  s.finish();
  expect(s.findings()).toEqual([]);
});

it('uses saved identities to reject a request preceding its own contract even when names look correct', () => {
  const s = sample();
  s.save('grow_contract', s.requests);
  s.save('grow_fulfillment', [...s.roots, ...s.confirmations]);
  s.save('trace_evidence');
  s.finish();
  expect(s.findings()[0]?.reason).toContain('contract must precede');
});

it('rejects confirmations committed before their requests or missing a reference', () => {
  const s = sample();
  s.save('grow_contract', s.roots);
  s.save('upsert_entities', s.confirmations);
  s.save('upsert_entities', s.requests);
  s.finish();
  expect(s.findings()[0]?.reason).toContain('later request');
  s.finalDocument.relationships = [];
  expect(s.findings()[0]?.reason).toContain('missing root contract');
});

it('requires evidence of rejected writes and saved versions even when later edits succeed', () => {
  const s = sample();
  s.save('grow_contract', s.roots);
  s.save('grow_fulfillment', [...s.requests, ...s.confirmations]);
  expect(s.findings()[0]?.reason).toContain('missing saved story');
  s.call('upsert_stories', 'timeout', 'failed');
  s.finish();
  expect(s.findings()[0]?.verdict).toBe('missing');
  s.toolCalls.splice(4, 2);
  expect(s.findings()).toEqual([]);
  s.save('upsert_stories', [], [], { revision: 5 });
  expect(s.findings()[0]?.reason).toContain('inconsistent saved revision');
});
