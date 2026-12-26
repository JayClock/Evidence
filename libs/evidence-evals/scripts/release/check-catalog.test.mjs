import assert from 'node:assert/strict';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { businessPresets } from '../../../evidence-model-core/src/archetypes/presets.ts';
import { readCaseFile } from '../p5/inputs.mjs';
import { catalog, checkIds, validateCatalog } from './check-catalog.mjs';
import { fullBatches, preflight, taskKeys } from './batches.mjs';

const dir = new URL('../../promptfoo/', import.meta.url);
const yaml = (name) => parse(readFileSync(new URL(name, dir), 'utf8'));

test('every formal case has an explicit frozen check list', () => {
  const entries = validateCatalog();
  for (const suite of ['homepage-presets', 'regression', 'staged-evolution']) {
    for (const ref of yaml(suite + '.yaml').tests) {
      for (const item of readCaseFile(fileURLToPath(dir), ref, parse)) {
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

test('preflight resolves internal materials before accepting all 127 formal trials', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'eval-preflight-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, 'libs/evidence-evals');
  mkdirSync(project, { recursive: true });
  const promptfoo = join(project, 'promptfoo');
  cpSync(dir, promptfoo, { recursive: true });
  const archetypes = join(root, 'libs/evidence-model-core/src/archetypes');
  mkdirSync(archetypes, { recursive: true });
  cpSync(
    new URL(
      '../../../evidence-model-core/src/archetypes/presets.ts',
      import.meta.url,
    ),
    join(archetypes, 'presets.ts'),
  );
  const verify = () => preflight(root, parse);
  const frozen = verify();
  const formal = fullBatches.flatMap(taskKeys);
  assert.equal(new Set(formal).size, 127);
  for (const key of formal)
    assert.ok(frozen.has(key.slice(0, key.lastIndexOf('/'))), key);
  assert.equal(
    frozen.get('homepage-presets/HP01').vars.material,
    businessPresets.find(({ id }) => id === 'saas_purchase').content,
  );
  const material = join(promptfoo, 'materials/R01.txt');
  const bytes = readFileSync(material);
  assert.equal(
    frozen.get('regression/R01').vars.material,
    bytes.toString().trim(),
  );
  writeFileSync(material, ' ');
  assert.throws(verify, /Empty evaluation input: materials\/R01\.txt/);
  writeFileSync(material, bytes);
  const routing = join(promptfoo, 'cases/routing.yaml');
  writeFileSync(
    routing,
    readFileSync(routing, 'utf8').replace(
      'file://materials/R01.txt',
      'file://../R01.txt',
    ),
  );
  assert.throws(verify, /Expected file:\/\/materials\/R01\.txt for R01/);
});

const archiveRoot = process.env.EVIDENCE_HISTORY_ROOT;
test(
  'replays the reviewed evidence and distinguishes unproven constraints',
  { skip: !archiveRoot },
  async () => {
    const { default: grade } = await import(
      '../../dist/promptfoo/sensorAssert.js'
    );
    const { currentCriteria } = await import('../p5/replay.mjs');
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
