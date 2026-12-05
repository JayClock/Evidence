import { createHash } from 'node:crypto';
import {
  parseModelSourceFiles,
  serializeDomainModel,
} from '@evidence-poc/evidence-model-core';
import { procurementEvolution } from '../testing/procurement.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import { validateProjection } from '../model/designOverlay.js';
import { renderOutputs } from './manifestRenderer.js';

const digest = (content: string) =>
  createHash('sha256').update(content, 'utf8').digest('hex');
interface Manifest {
  inputs: Record<string, string>;
  outputs: Record<string, { sha256: string; bytes: number }>;
}
const mismatches = (files: Record<string, string>): string[] => {
  const manifest = JSON.parse(files['manifest.json']!) as Manifest;
  const names = [
    ...new Set([
      ...Object.keys(manifest.outputs),
      ...Object.keys(files).filter((name) => name !== 'manifest.json'),
    ]),
  ].sort();
  return names.filter((name) => {
    const content = files[name];
    const entry = manifest.outputs[name];
    return (
      content === undefined ||
      entry === undefined ||
      entry.sha256 !== digest(content) ||
      entry.bytes !== Buffer.byteLength(content, 'utf8')
    );
  });
};

describe('deterministic delivery integrity', () => {
  it.each(
    procurementEvolution().map(
      (document, index) => [index + 1, document] as const,
    ),
  )(
    'renders stage %s repeatedly and round-trips model sources without byte drift',
    (_stage, document) => {
      document.manifest.name = '采购协议 · Δ';
      const original = JSON.stringify(document);
      const snapshot = buildSelectedDelivery(document);
      const files = renderOutputs(snapshot);
      expect(mismatches(files)).toEqual([]);
      expect(
        renderOutputs(buildSelectedDelivery(structuredClone(document))),
      ).toEqual(files);
      const reordered = structuredClone(document);
      reordered.entities.reverse();
      reordered.relationships.reverse();
      reordered.rules.reverse();
      expect(renderOutputs(buildSelectedDelivery(reordered))).toEqual(files);
      const parsed = parseModelSourceFiles(serializeDomainModel(document));
      expect(parsed.issues).toEqual([]);
      expect(renderOutputs(buildSelectedDelivery(parsed.document))).toEqual(
        files,
      );
      expect(JSON.stringify(document)).toBe(original);
      const manifest = JSON.parse(files['manifest.json']!) as Manifest;
      expect(manifest).toHaveProperty(
        'runtime.dependencies.ajv',
        expect.stringMatching(/^\d+\.\d+\.\d+$/),
      );
      expect(manifest.inputs).toEqual(snapshot.digests);
      expect(manifest.outputs).not.toHaveProperty('manifest.json');
      expect(Object.keys(files).sort()).toEqual(
        [
          'http-journeys.json',
          'limitations.md',
          'manifest.json',
          'openapi.json',
          'projection.json',
          'routes.json',
          'topology.json',
          ...snapshot.contexts
            .filter(({ routes }) => routes.length !== 0)
            .flatMap(({ id }) => [
              `contexts/${id}/README.md`,
              `contexts/${id}/openapi.json`,
            ]),
        ]
          .filter(
            (name) =>
              name !== 'limitations.md' || snapshot.limitations.length > 0,
          )
          .sort(),
      );
      expect(validateProjection(JSON.parse(files['projection.json']!))).toEqual(
        [],
      );
      expect(files['projection.json']).toBe(canonicalJson(snapshot));
      expect(files['openapi.json']).toBe(canonicalJson(snapshot.openapi));
      expect(files['routes.json']).toBe(canonicalJson(snapshot.routes));
      expect(JSON.parse(files['http-journeys.json']!)).toEqual({
        runtimeValidated: false,
        journeys: snapshot.journeys,
        hypermediaFormat: 'hal',
        hypermedia: snapshot.hypermedia,
        affordances: snapshot.affordances,
      });
      expect(manifest.outputs['openapi.json']!.bytes).toBeGreaterThan(
        files['openapi.json']!.length,
      );
    },
  );

  it('detects altered, missing and unmanifested files using exact UTF-8 bytes', () => {
    const files = renderOutputs(
      buildSelectedDelivery(procurementEvolution()[3]!),
    );
    expect(
      mismatches({ ...files, 'openapi.json': files['openapi.json'] + '\r\n' }),
    ).toEqual(['openapi.json']);
    const missing = { ...files };
    delete missing['routes.json'];
    expect(mismatches(missing)).toEqual(['routes.json']);
    expect(mismatches({ ...files, 'extra.json': '{}' })).toEqual([
      'extra.json',
    ]);
  });
});
