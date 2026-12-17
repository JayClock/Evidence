import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const targeted = {
  regression: ['V01', 'S02', 'S06', 'S07'],
  'homepage-presets': ['HP02', 'HP03', 'HP06'],
};
const sources = [
  [
    'status.json',
    'e8aca6d60f1a7ea0ae5a16ffdc0b4e750e2bfbb9c0f081100bfd497f5272a26b',
  ],
  [
    'A-regression.json',
    '125ca9cc5e44663bb220f3eec1d774a8f1d85c9e453ce100d99281de71a888f4',
    'regression',
  ],
  [
    'B-homepage.json',
    '50d0e1ad65365eb2311d61edc9254fb7be45236c358ceafcd0dab709e06a2542',
    'homepage-presets',
  ],
];
export const key = ({ suite, caseId, repeatIndex }) =>
  [suite, caseId, repeatIndex].join('/');
export const sha256 = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');
export function checkedJson(bytes, expected, name) {
  if (sha256(bytes) !== expected) throw new Error('SHA-256 mismatch: ' + name);
  return JSON.parse(bytes.toString());
}
export function readArchive(directory) {
  return sources.flatMap(([file, digest, suite]) => {
    const doc = checkedJson(readFileSync(join(directory, file)), digest, file);
    if (!suite) return [];
    return indexTrials(doc, suite, targeted[suite], 3).map((trial) => ({
      ...trial,
      source: { file, digest, id: trial.row.id },
    }));
  });
}

// Promptfoo can finish concurrent repeats out of order. Never zip by index.
export function indexTrials(
  report,
  suite,
  ids,
  repeat,
  polarity,
  { structured = false, echo = false } = {},
) {
  const expected = new Set(
    ids.flatMap((caseId) =>
      Array.from({ length: repeat }, (_, repeatIndex) =>
        key({ suite, caseId, repeatIndex }),
      ),
    ),
  );
  const rows = report.results?.results;
  if (!Array.isArray(rows) || report.results?.stats?.errors !== 0)
    throw new Error('Missing results or execution errors: ' + suite);
  const trials = rows.map((row) => {
    const caseId = row.testCase?.description?.split(' ')[0];
    const trial = {
      suite,
      caseId,
      repeatIndex:
        row.repeatIndex === undefined && repeat === 1 ? 0 : row.repeatIndex,
      row,
    };
    const id = key(trial);
    if (!Number.isInteger(trial.repeatIndex) || !expected.delete(id))
      throw new Error('Unexpected or duplicate trial: ' + id);
    const components = row.gradingResult?.componentResults;
    const types = structured
      ? echo
        ? ['Business response']
        : ['Model and trajectory', 'Business response']
      : polarity
        ? [polarity.get(caseId)]
        : ['javascript', 'llm-rubric'];
    if (
      !Array.isArray(components) ||
      components.length !== types.length ||
      types.some(
        (type) =>
          !type ||
          !components.some(
            (c) =>
              (structured
                ? c.assertion?.type === 'javascript' &&
                  c.assertion?.metric === type
                : c.assertion?.type === type) &&
              typeof c.pass === 'boolean' &&
              typeof c.reason === 'string',
          ),
      ) ||
      row.response?.error ||
      row.success !== components.every((c) => c.pass) ||
      row.failureReason !== (row.success ? 0 : 1)
    )
      throw new Error('Incomplete assertions or execution error: ' + id);
    return trial;
  });
  if (expected.size)
    throw new Error('Missing trials: ' + [...expected].join(', '));
  return trials;
}

export function pairCalls(events) {
  const calls = new Map();
  for (const event of events) {
    const id = event.toolCallId;
    if (!id) throw new Error('Missing toolCallId');
    if (event.sessionUpdate === 'tool_call') {
      if (calls.has(id) || !event.name)
        throw new Error('Invalid tool request ' + id);
      calls.set(id, { toolCallId: id, name: event.name });
    } else if (event.sessionUpdate === 'tool_call_update') {
      const call = calls.get(id);
      if (!call || call.status || (event.name && event.name !== call.name))
        throw new Error('Unpaired tool update ' + id);
      if (['completed', 'failed'].includes(event.status)) {
        if (event.rawOutput == null) throw new Error('Missing receipt ' + id);
        call.status = event.status;
      }
    } else throw new Error('Unknown tool event');
  }
  const ordered = [...calls.values()];
  if (ordered.some((c) => !c.status))
    throw new Error('Incomplete tool results');
  return ordered;
}

function documentPresent(doc) {
  return (
    doc?.manifest &&
    [
      'stories',
      'entities',
      'relationships',
      'rules',
      'journeys',
      'readStories',
    ].every((k) => Array.isArray(doc[k]))
  );
}
export function evidence(row) {
  const { metadata: m, tokenUsage: usage, output } = row.response ?? {};
  if (
    typeof output !== 'string' ||
    !row.vars?.checks ||
    !row.vars.request ||
    !row.vars.criterion ||
    !Number.isFinite(usage?.total) ||
    usage.total <= 0 ||
    !Number.isFinite(usage.cached) ||
    usage.cached < 0 ||
    usage.cached > usage.total
  )
    throw new Error('Missing answer, checks or token usage');
  if (
    !documentPresent(m?.beforeDocument) ||
    !documentPresent(m.finalDocument) ||
    !Array.isArray(m.sensorOutcome?.report?.issues) ||
    !Array.isArray(m.writeTools) ||
    !Array.isArray(m.toolCalls) ||
    !Number.isInteger(m.draftMetrics?.llmTurns)
  )
    throw new Error('Missing model, sensor report or trajectory');
  if (
    !Array.isArray(m.turnSnapshots) ||
    !m.turnSnapshots.length ||
    m.turnEnds?.length !== m.turnSnapshots.length ||
    m.turnOutputs?.length !== m.turnSnapshots.length ||
    m.turnEnds.at(-1) !== m.toolCalls.length ||
    m.turnSnapshots.some(
      (s, i) =>
        !documentPresent(s.document) ||
        s.turn !== i + 1 ||
        !Number.isInteger(m.turnEnds[i]) ||
        m.turnEnds[i] < (m.turnEnds[i - 1] ?? 0),
    )
  )
    throw new Error('Missing or invalid turn snapshots');
  return pairCalls(m.toolCalls);
}
