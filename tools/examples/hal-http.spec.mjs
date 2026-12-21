import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { halType, httpSurface, sendJson } from './hal-http.mjs';

const path = '/catalog~preview';
const detail = `${path}/{itemId}`;
const context = 'catalog-domain';
const source = {
  modelId: 'catalog',
  modelDigest: 'model',
  policyDigest: 'policy',
};
const operation = (routeId, method, path, allowedRoles) => ({
  routeId,
  operationId: routeId,
  path,
  pointer: `#/paths/${path.replaceAll('~', '~0').replaceAll('/', '~1')}/${method.toLowerCase()}`,
  method,
  entityRef: 'catalog-item',
  allowedRoles,
});

function publication(t) {
  const workspace = mkdtempSync(join(tmpdir(), 'hal-publication-'));
  t.after(() => rmSync(workspace, { recursive: true, force: true }));
  const write = (file, value) => {
    const target = join(workspace, '.evidence/delivery', file);
    const bytes = JSON.stringify(value);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    return {
      file: file.split('/').at(-1),
      byteDigest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    };
  };
  const list = operation('list', 'GET', path, ['other']);
  const item = operation('detail', 'GET', detail, ['reader']);
  const create = {
    ...operation('create', 'POST', path, ['author']),
    canonicalReadRouteId: item.routeId,
  };
  const domainRead = {
    routeId: list.routeId,
    operationId: list.operationId,
    pointer: list.pointer,
    sliceKey: 'read-catalog',
    allowedRoles: ['reader'],
  };
  const spec = {
    openapi: '3.1.0',
    paths: {
      [path]: {
        get: {
          operationId: list.operationId,
          parameters: [{ $ref: '#/components/parameters/page%20limit' }],
          responses: {
            200: {
              content: {
                [halType]: {
                  schema: { $ref: '#/components/schemas/catalog~1page' },
                },
              },
            },
          },
        },
        post: { operationId: create.operationId, responses: { 201: {} } },
      },
      [detail]: {
        get: { operationId: item.operationId, responses: { 200: {} } },
      },
    },
    components: {
      parameters: {
        'page limit': { name: 'limit', schema: { default: 2, maximum: 3 } },
      },
      schemas: {
        'catalog/page': {
          properties: {
            _embedded: {
              properties: {
                'ev:items': {
                  items: { $ref: '#/components/schemas/item~0summary' },
                },
              },
            },
          },
        },
        'item~summary': { properties: { id: {}, title: {} } },
      },
    },
  };
  const resources = {
    kind: 'ImplementationDomainResources',
    source: { ...source, planDigest: 'plan' },
    data: {
      seeds: [],
      reads: [
        domainRead,
        {
          ...domainRead,
          routeId: item.routeId,
          operationId: item.operationId,
          pointer: item.pointer,
        },
      ],
    },
  };
  const manifest = {
    kind: 'ImplementationManifest',
    source,
    data: {
      fileBase: 'implementation-root',
      openApiBase: 'release-root',
      planDigest: 'plan',
      contexts: [
        { id: context, kind: 'domain' },
        { id: 'ordering', kind: 'channel' },
      ],
      slices: [
        {
          sliceKey: 'read-catalog',
          contextRef: context,
          operations: [list, item],
        },
        {
          sliceKey: 'order-item',
          contextRef: 'ordering',
          operations: [create],
        },
      ],
      excludedOperations: [],
    },
  };
  const publish = () => {
    manifest.data.openApi = write('release/openapi.json', spec);
    manifest.data.shared = {
      domainResources: write('implementation/domain-resources.json', resources),
    };
    write('implementation/manifest.json', manifest);
  };
  return { workspace, manifest, spec, resources, create, publish };
}

test('serves the single OpenAPI document and uses operation context and domain read policy', async (t) => {
  const { spec, workspace, publish } = publication(t);
  publish();
  const surface = httpSurface(workspace, [context]);
  assert.deepEqual(surface.routeFor('GET', path).roles, ['reader']);
  assert.equal(surface.routeFor('POST', path), undefined);
  const writeSurface = httpSurface(workspace, ['ordering']);
  const order = writeSurface.routeFor('POST', path);
  assert.equal(
    writeSurface.locationFor(order, path, 'one/two'),
    `${path}/one%2Ftwo`,
  );
  assert.equal(writeSurface.routeFor('GET', detail), undefined);

  const server = createServer((req, res) => {
    if (surface.prepare(req, res))
      sendJson(
        res,
        200,
        surface.page(req, [{ id: '1', title: 'Item', internal: true }]),
      );
  }).listen(0, '127.0.0.1');
  t.after(() => new Promise((done) => server.close(done)));
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  assert.deepEqual(await (await fetch(`${origin}/openapi.json`)).json(), spec);
  assert.equal(
    (await fetch(`${origin}/components/schemas/item.json`)).status,
    404,
  );
  const post = await fetch(origin + path, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD, OPTIONS');
  const page = await (await fetch(origin + path)).json();
  assert.deepEqual(page._embedded['ev:items'], [{ id: '1', title: 'Item' }]);
});

test('rejects wrong operation and domain bindings and external schema references', (t) => {
  const { workspace, manifest, spec, resources, create, publish } =
    publication(t);
  const list = manifest.data.slices[0].operations[0];
  const pointer = list.pointer;
  list.pointer = create.pointer;
  publish();
  assert.throws(
    () => httpSurface(workspace),
    /Invalid OpenAPI operation binding/,
  );
  list.pointer = pointer;
  create.canonicalReadRouteId = 'gone';
  publish();
  assert.throws(() => httpSurface(workspace), /Invalid canonical GET/);
  create.canonicalReadRouteId = 'detail';
  const [policy] = resources.data.reads.splice(0, 1);
  publish();
  assert.throws(() => httpSurface(workspace), /Missing domain read policy/);
  resources.data.reads.push({ ...policy, sliceKey: 'order-item' });
  publish();
  assert.throws(() => httpSurface(workspace), /Invalid domain read binding/);
  resources.data.reads.pop();
  resources.data.reads.push(policy);
  spec.components.schemas['catalog/page'].$ref =
    './components/schemas/old.json';
  publish();
  assert.throws(
    () => httpSurface(workspace),
    /Expected a local OpenAPI reference/,
  );
  manifest.data.sliceVersion = 2;
  publish();
  assert.throws(
    () => httpSurface(workspace),
    /Expected current ImplementationManifest/,
  );
});
