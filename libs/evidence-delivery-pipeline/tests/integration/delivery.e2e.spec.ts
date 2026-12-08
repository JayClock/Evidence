import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import {
  indexPaths,
  runAcceptanceSuite,
} from '@evidence-poc/evidence-acceptance';
import {
  EVIDENCE_CURIE,
  HYPERMEDIA_MEDIA_TYPES,
} from '@evidence-poc/evidence-api/delivery';
import {
  createAcceptanceModel,
  EXAMPLE_AS_OF,
} from '@evidence-poc/evidence-api/testing';
import {
  initializeWorkspace,
  writeDirectoryAtomically,
} from '@evidence-poc/evidence-model-io';
import { renderDeliverables } from '../../src/index.js';

it.each(['hal', 'hal-forms'] as const)(
  'links the %s release and acceptance index and runs an exported smoke flow',
  async (hypermediaFormat) => {
    const root = await mkdtemp(path.join(tmpdir(), 'evidence-delivery-e2e-'));
    const server = createServer((request, response) => {
      const href = '/agreements/agreement-001';
      if (request.method !== 'POST' || request.url !== '/agreements') {
        response.writeHead(404).end();
        return;
      }
      request.resume();
      response
        .writeHead(201, {
          'content-type': HYPERMEDIA_MEDIA_TYPES[hypermediaFormat],
          location: href,
        })
        .end(
          JSON.stringify({
            id: 'agreement-001',
            signed_at: EXAMPLE_AS_OF,
            _links: { self: { href }, curies: [EVIDENCE_CURIE] },
          }),
        );
    });
    try {
      const model = createAcceptanceModel();
      const payment = model.stories[0]!;
      model.stories.push({
        ...payment,
        id: 'sign-only',
        steps: [payment.steps[0]!],
      });
      const workspace = await initializeWorkspace(root, model);
      const { files, releaseFiles } = await renderDeliverables(model, {
        openapi: true,
        tests: true,
        hypermediaFormat,
      });
      writeDirectoryAtomically(workspace.release, releaseFiles);
      writeDirectoryAtomically(workspace.acceptance, files);
      const readJson = async (file: string) =>
        JSON.parse(await readFile(path.join(root, file), 'utf8'));
      const manifest = await readJson(indexPaths.manifestFile);
      expect(manifest.schemaVersion).toBe('3.0');
      expect(manifest.slices.length).toBeGreaterThan(0);
      for (const { file } of manifest.slices) {
        const { refs } = await readJson(file);
        for (const ref of [refs.post, refs.get].filter(Boolean)) {
          const [operationFile, verb] = ref.operation.split('#/');
          expect((await readJson(operationFile))[verb]).toHaveProperty(
            'operationId',
          );
          for (const schema of ref.schemas)
            expect(await readJson(schema)).toBeTruthy();
        }
      }
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      const address = server.address();
      if (!address || typeof address === 'string')
        throw new Error('Expected a loopback address');
      const result = await runAcceptanceSuite({
        suitePath: workspace.acceptance,
        workspaceRoot: root,
        targetUrl: `http://127.0.0.1:${address.port}`,
        tiers: ['smoke'],
        filter: 'sign-only',
      });
      expect(result.passed, JSON.stringify(result.steps)).toBe(true);
      expect(result.steps.map(({ name }) => name)).toEqual([
        'sign-only#signed',
      ]);
    } finally {
      try {
        if (server.listening) {
          await new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
            server.closeAllConnections();
          });
        }
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    }
  },
  20_000,
);
