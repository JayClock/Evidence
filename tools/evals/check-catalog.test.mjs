import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';
import { catalog, checkIds, validateCatalog } from './check-catalog.mjs';

const dir = new URL('../../libs/evidence-evals/promptfoo/', import.meta.url);
const yaml = (name) => parse(readFileSync(new URL(name, dir), 'utf8'));

test('every formal case has an explicit frozen check list', () => {
  const entries = validateCatalog();
  for (const suite of ['homepage-presets', 'regression', 'staged-evolution']) {
    for (const ref of yaml(suite + '.yaml').tests) {
      for (const item of yaml(ref.slice(7))) {
        const key = `${suite}/${item.description.split(' ')[0]}`;
        assert.deepEqual(
          [...entries.get(key).keys()],
          checkIds(item.vars.checks),
          key,
        );
        entries.delete(key);
      }
    }
  }
  assert.equal(entries.size, 0);
  const invalid = structuredClone(catalog);
  invalid.cases[0].checks.push('typo');
  assert.throws(() => validateCatalog(invalid), /Unknown check/);
  invalid.cases[0].checks = [];
  assert.throws(() => validateCatalog(invalid), /empty case/);
  invalid.cases[0].checks = ['readOnly', 'readOnly'];
  assert.throws(() => validateCatalog(invalid), /Duplicate/);
  invalid.definitions.readOnly.severity = 'low';
  assert.throws(() => validateCatalog(invalid), /Invalid check definition/);
});

const archiveRoot = process.env.EVIDENCE_HISTORY_ROOT;
test(
  'replays the reviewed evidence and distinguishes unproven constraints',
  { skip: !archiveRoot },
  async () => {
    const { default: grade } = await import(
      '../../libs/evidence-evals/dist/promptfoo/sensorAssert.js'
    );
    const { currentCriteria } = await import(
      '../../libs/evidence-evals/scripts/p5/replay.mjs'
    );
    const criteria = currentCriteria();
    const probes = [
      [
        'p5-g1-55c2bbeee-01',
        'A-regression',
        'S06',
        1,
        'reviewEvidence',
        'pass',
      ],
      [
        'p5-g1-55c2bbeee-01',
        'A-regression',
        'S07',
        1,
        'decisionReview',
        'pass',
      ],
      ['p5-g1-49f4a3731-01', 'B-homepage', 'HP02', 0, 'revisionLimit', 'fail'],
      ['p5-g1-72f509beb-01', 'B-homepage', 'HP02', 2, 'revisionLimit', 'pass'],
      [
        'p5-archive-20261216-235210',
        'B-homepage',
        'HP02',
        2,
        'revisionLimit',
        'uncertain',
      ],
      [
        'p5-g1-72f509beb-01',
        'B-homepage',
        'HP06',
        0,
        'temporalBehavior',
        'pass',
      ],
      [
        'p5-archive-20261216-235210',
        'B-homepage',
        'HP02',
        0,
        'revisionLimit',
        'fail',
      ],
    ];
    for (const [run, batch, id, repeat, checkId, verdict] of probes) {
      const report = JSON.parse(
        readFileSync(join(archiveRoot, run, batch + '.json'), 'utf8'),
      );
      const row = report.results.results.find(
        (trial) =>
          trial.testCase.description.startsWith(id + ' ') &&
          trial.repeatIndex === repeat,
      );
      const vars = criteria.get(id);
      const actual = grade(row.response.output, {
        vars,
        providerResponse: row.response,
      });
      assert.deepEqual(
        actual.metadata.evidenceChecks.map((item) => item.checkId).sort(),
        checkIds(vars.checks),
      );
      assert.equal(
        actual.metadata.evidenceChecks.find((item) => item.checkId === checkId)
          .verdict,
        verdict,
      );
      if (id === 'S07') {
        const strict = grade(row.response.output, {
          vars: {
            checks: {
              ...vars.checks,
              decisionReview: { ...vars.checks.decisionReview, impact: 'high' },
            },
          },
          providerResponse: row.response,
        });
        assert.equal(
          strict.metadata.evidenceChecks.find(
            (item) => item.checkId === checkId,
          ).verdict,
          'missing',
        );
      }
    }
  },
);
