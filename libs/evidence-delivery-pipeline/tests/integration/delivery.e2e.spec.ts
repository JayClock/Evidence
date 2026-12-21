import { readPublishedContract } from '@evidence/api';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import {
  indexPaths,
  prepareAcceptancePlan,
  readAcceptanceSuite,
} from '@evidence/acceptance';
import {
  EVIDENCE_CURIE,
  HAL_MEDIA_TYPE,
  pointerTarget,
} from '@evidence/api/delivery';
import { createAcceptanceModel, EXAMPLE_AS_OF } from '@evidence/api/testing';
import {
  initializeWorkspace,
  writeDirectoryAtomically,
} from '@evidence/model-io';
import { renderDeliverables } from '../../src/index.js';

it('resolves operation and schema references from published cards and runs a plan smoke flow', async () => {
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
        'content-type': HAL_MEDIA_TYPE,
        location: href,
      })
      .end(
        JSON.stringify({
          id: 'agreement-001',
          signed_at: EXAMPLE_AS_OF,
          _links: {
            self: { href },
            collection: { href: '/agreements' },
            start: { href: '/' },
            curies: [EVIDENCE_CURIE],
            'ev:child-payments': { href: `${href}/payments` },
          },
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
    const { files, releaseFiles, implementationFiles } =
      await renderDeliverables(model, {
        openapi: true,
        tests: true,
      });
    writeDirectoryAtomically(workspace.release, releaseFiles);
    writeDirectoryAtomically(workspace.acceptance, files);
    const directory = path.join(root, path.dirname(indexPaths.manifestFile));
    writeDirectoryAtomically(directory, implementationFiles!);
    const manifest = JSON.parse(
      await readFile(path.join(root, indexPaths.manifestFile), 'utf8'),
    );
    const openApi = readPublishedContract(root);
    expect(manifest.data.openApi.file).toBe('openapi.json');
    expect(manifest.data.slices.length).toBeGreaterThan(0);
    for (const { file, sliceKey } of manifest.data.slices) {
      const { data } = JSON.parse(
        await readFile(path.join(directory, file), 'utf8'),
      );
      expect(data.sliceKey).toBe(sliceKey);
      for (const ref of [...data.operations, ...data.supportingReads]) {
        expect(pointerTarget(openApi, ref.pointer)).toEqual(ref.operation);
        expect(ref.operation.operationId).toBe(ref.operationId);
        for (const [pointer, schema] of Object.entries(ref.references))
          expect(pointerTarget(openApi, pointer)).toEqual(schema);
      }
    }
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('Expected a loopback address');
    const prepared = await prepareAcceptancePlan({
      suitePath: workspace.acceptance,
      current: {
        plan: await readAcceptanceSuite(workspace.acceptance),
        openApi,
      },
      targetUrl: `http://127.0.0.1:${address.port}`,
      authProfiles: {
        primary: { [payment.steps[0]!.actorRef]: { token: 'test-buyer' } },
      },
      tiers: ['smoke'],
      filter: 'sign-only',
    });
    const result = await prepared.execute();
    expect(result.passed, JSON.stringify(result.steps)).toBe(true);
    expect(result.steps.map(({ name }) => name)).toEqual(['sign-only#signed']);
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
}, 20_000);
