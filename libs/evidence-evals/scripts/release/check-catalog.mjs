import { readFileSync } from 'node:fs';

export const catalog = JSON.parse(
  readFileSync(new URL('./checks.json', import.meta.url), 'utf8'),
);

const implicit = [
  'nativeSensors',
  'writeTrajectory',
  'turnBudgets',
  'maxToolCalls',
  'maxTotalTokens',
];
const aliases = {
  requiredTools: 'toolContract',
  forbiddenTools: 'toolContract',
  onlyStoryId: 'toolContract',
  noWriteToolsCalled: 'readOnly',
  readOnlyTurns: 'readOnly',
  maxLlmTurns: 'turnBudgets',
  maxLatencyMs: 'turnBudgets',
  maxFirstInputTokens: 'turnBudgets',
  firstStory: 'storyReview',
  firstJourney: 'storyReview',
  expectedStoryBlocker: 'nativeSensors',
  expectedAssertionConflict: 'nativeSensors',
};

export function checkIds(checks) {
  if (!checks || !Object.keys(checks).length)
    throw new Error('Empty case checks');
  return [
    ...new Set([
      ...implicit,
      ...(checks.contractNotice ? ['noticeFields'] : []),
      ...Object.keys(checks)
        .filter((name) => checks[name] !== false)
        .map((name) => aliases[name] ?? name),
    ]),
  ].sort();
}

export function validateCatalog(input = catalog) {
  const entries = new Map();
  for (const [checkId, spec] of Object.entries(input.definitions)) {
    if (
      !['redline', 'quality', 'evidence'].includes(spec.severity) ||
      ['basis', 'owner', 'evidenceRef', 'positive', 'negative'].some(
        (field) => typeof spec[field] !== 'string' || !spec[field].trim(),
      )
    )
      throw new Error('Invalid check definition: ' + checkId);
  }
  for (const { suite, caseId, checks } of input.cases) {
    const key = `${suite}/${caseId}`;
    if (
      !suite ||
      !caseId ||
      entries.has(key) ||
      !checks.length ||
      new Set(checks).size !== checks.length
    )
      throw new Error('Duplicate or empty case: ' + key);
    if (checks.some((name) => !Object.hasOwn(input.definitions, name)))
      throw new Error('Unknown check in ' + key);
    entries.set(
      key,
      new Map(checks.map((name) => [name, input.definitions[name]])),
    );
  }
  return entries;
}
