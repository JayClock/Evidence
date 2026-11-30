import { fileURLToPath } from 'node:url';
import { buildFmCheckReport } from './fmCheck.js';
import { readModelRoot } from '../../tests/support/modelRoot.js';
import { compileCelExpression } from '@evidence-poc/evidence-cel';

it('keeps the full-spectrum example schema-valid, traceable and CEL-compilable', async () => {
  const parsed = await readModelRoot(
    fileURLToPath(
      new URL(
        '../../tests/fixtures/models/multi-context-procurement/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(parsed.issues).toEqual([]);
  const { report } = buildFmCheckReport({ model: parsed.document });
  expect(report.errors).toEqual([]);
  expect(report.valid).toBe(true);
  for (const rule of parsed.document.rules)
    expect(() => compileCelExpression(rule.expression)).not.toThrow();
});
