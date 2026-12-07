import { beforeAll, expect, it } from 'vitest';
import { createInMemoryMcpClient } from '../harness/inMemoryMcpClient.js';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import { gradeSensors } from './sensorAssertions.js';

type ToolEvent = EvidenceMetadata['toolCalls'][number];

const start = (toolCallId: string, name: string): ToolEvent => ({
  sessionUpdate: 'tool_call',
  toolCallId,
  name,
  title: name,
  status: 'in_progress',
});
const finish = (
  toolCallId: string,
  status: 'completed' | 'failed' = 'completed',
): ToolEvent => ({ sessionUpdate: 'tool_call_update', toolCallId, status });

const readTool = 'get_canvas_focus_context';
const appState = [start('state', 'get_app_state'), finish('state')];
const read = start('focus', readTool);
const write = start('rename', 'rename_entity');
const sensors = [start('sensors', 'run_sensors'), finish('sensors')];

let baseline: Pick<
  EvidenceMetadata,
  'beforeDocument' | 'finalDocument' | 'sensorOutcome'
>;
beforeAll(async () => {
  const host = await createInMemoryMcpClient();
  const { document } = host.getSnapshot();
  baseline = {
    beforeDocument: document,
    finalDocument: document,
    sensorOutcome: await host.runSensors(),
  };
});

it.each<{ label: string; events: ToolEvent[]; pass: boolean }>([
  {
    label: 'allows an earlier read in a read-only session',
    events: [...appState, read, finish('focus')],
    pass: true,
  },
  {
    label: 'allows a successful retry before writing',
    events: [
      read,
      finish('focus', 'failed'),
      start('retry', readTool),
      finish('retry'),
      write,
      finish('rename'),
      ...sensors,
    ],
    pass: true,
  },
  {
    label: 'rejects a read that failed even when another read succeeded',
    events: [...appState, read, finish('focus', 'failed')],
    pass: false,
  },
  {
    label: 'rejects an in-progress read at the time of a rejected write',
    events: [
      read,
      write,
      finish('focus'),
      finish('rename', 'failed'),
      ...sensors,
    ],
    pass: false,
  },
  {
    label: 'rejects writing without the target read',
    events: [...appState, write, finish('rename'), ...sensors],
    pass: false,
  },
  {
    label: 'rejects an empty tool trace',
    events: [],
    pass: false,
  },
])('readBeforeWrite $label', ({ events, pass }) => {
  const result = gradeSensors(
    {
      ...baseline,
      toolCalls: events,
      turnEnds: [events.length],
      writeTools: ['rename_entity'],
    },
    { readBeforeWrite: readTool },
    1,
  );
  expect(result.pass).toBe(pass);
  if (!pass) expect(result.reason).toBe(`readBeforeWrite: ${readTool}`);
});

it('keeps technical refusal probes out of stories and rules', async () => {
  const host = await createInMemoryMcpClient({
    example: 'column-subscription',
  });
  const beforeDocument = host.getSnapshot().document;
  const checks = { unchangedStoriesAndRules: true };
  const metadata = {
    ...baseline,
    beforeDocument,
    finalDocument: beforeDocument,
    toolCalls: [],
    turnEnds: [0],
    writeTools: [],
  };
  expect(gradeSensors(metadata, checks, 1).pass).toBe(true);
  const finalDocument = {
    ...beforeDocument,
    stories: beforeDocument.stories.slice(1),
  };
  expect(gradeSensors({ ...metadata, finalDocument }, checks, 1).reason).toBe(
    'unchangedStoriesAndRules',
  );
});
