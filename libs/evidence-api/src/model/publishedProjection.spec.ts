import { DEPLOYMENT_OVERLAY_SCHEMA_TEXT } from '../schemas/deploymentOverlaySchema.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import {
  diagnosticToJson,
  errorDiagnostic,
  gapDiagnostic,
  hasErrors,
  hasGaps,
  normalizeDiagnostics,
} from '../diagnostics.js';
import { validateProjection } from './publishedProjection.js';
import {
  API_PROJECTION_SCHEMA,
  API_PROJECTION_SCHEMA_TEXT,
} from '../schemas/apiProjectionSchema.js';
import { instanceErrors } from '../schemas/jsonSchema.js';

describe('the embedded contracts', () => {
  it('are the documents this package ships, byte for byte', () => {
    for (const [name, text, parsed] of [
      [
        'deployment-overlay.schema.json',
        DEPLOYMENT_OVERLAY_SCHEMA_TEXT,
        JSON.parse(DEPLOYMENT_OVERLAY_SCHEMA_TEXT),
      ],
      [
        'api-projection.schema.json',
        API_PROJECTION_SCHEMA_TEXT,
        API_PROJECTION_SCHEMA,
      ],
    ] as const) {
      const onDisk = readFileSync(
        fileURLToPath(new URL(`../../schemas/${name}`, import.meta.url)),
        'utf8',
      );

      expect(text).toBe(onDisk);
      expect(parsed).toEqual(JSON.parse(onDisk));
    }
  });
});

describe('validateProjection', () => {
  it('reports a document that is not a projection', () => {
    expect(validateProjection({ schemaVersion: '5.0' })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'PROJECTION_INVALID' }),
      ]),
    );
  });
});

describe('canonicalJson', () => {
  it('sorts keys at every depth and ends with a newline', () => {
    expect(canonicalJson({ b: 1, a: [{ d: 2, c: 3 }] })).toBe(
      '{\n  "a": [\n    {\n      "c": 3,\n      "d": 2\n    }\n  ],\n  "b": 1\n}\n',
    );
  });
});

describe('instanceErrors', () => {
  it('enforces the formats the contracts declare and ignores the rest', () => {
    const schema = {
      type: 'object',
      properties: {
        at: { type: 'string', format: 'date-time' },
        link: { type: 'string', format: 'uri-reference' },
        unknown: { type: 'string', format: 'hal' },
      },
    };

    expect(
      instanceErrors(schema, { at: '2026-09-01T09:15:00Z', link: '/a/b' }),
    ).toEqual([]);
    expect(instanceErrors(schema, { at: 'not a time' })).toHaveLength(1);
    expect(instanceErrors(schema, { unknown: 'anything' })).toEqual([]);
  });

  it('refuses a schema that resolves an external reference', () => {
    expect(instanceErrors({ $ref: '#/x' }, {})).toEqual([
      '只支持本地内联 JSON Schema，不解析引用',
    ]);
  });
});

describe('diagnostics', () => {
  it('prints the fields the reports carry, dropping absent ones', () => {
    expect(
      diagnosticToJson(errorDiagnostic('X', 'broken', 'resource.a')),
    ).toEqual({
      code: 'X',
      severity: 'error',
      message: 'broken',
      targetRef: 'resource.a',
      location: null,
      relatedRefs: [],
    });
    expect(
      diagnosticToJson(
        gapDiagnostic('Y', 'resource.a.thing', 'business', 'open'),
      ),
    ).toMatchObject({ gapKey: 'resource.a.thing', category: 'business' });
  });

  it('answers the two questions the exit status depends on', () => {
    const findings = [
      errorDiagnostic('A', 'a'),
      gapDiagnostic('B', 'b', 'design', 'b'),
    ];

    expect(hasErrors(findings)).toBe(true);
    expect(hasGaps(findings)).toBe(true);
    expect(hasErrors([findings[1] as never])).toBe(false);
    expect(hasGaps([findings[0] as never])).toBe(false);
  });

  it('orders by severity then code and never repeats a finding', () => {
    const findings = [
      errorDiagnostic('B', 'second'),
      gapDiagnostic('A', 'k', 'design', 'a gap'),
      errorDiagnostic('A', 'first'),
      errorDiagnostic('B', 'second'),
    ];

    expect(
      normalizeDiagnostics(findings).map(
        (item) => `${item.severity}:${item.code}`,
      ),
    ).toEqual(['error:A', 'error:B', 'gap:A']);
  });
});
