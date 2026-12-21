import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { assertOpenApiContract } from '@evidence/api';
import { createScalarDocumentationProjector } from '@evidence/delivery-pipeline';
import { chromium } from 'playwright';
import { expect } from 'playwright/test';
import scalarAssets from '../../../libs/evidence-delivery-pipeline/src/scalarAssets.json' with { type: 'json' };

const { values: options } = parseArgs({
  options: {
    docs: { type: 'string' },
    operation: { type: 'string' },
    browser: { type: 'string' },
  },
});
assert(
  options.docs && options.operation,
  'Usage: node apps/desktop/tests/offline-documentation.mjs --docs <packaged CLI export docs directory> --operation <operationId> [--browser <Chromium executable>]',
);

const artifactDir = await realpath(
  await mkdtemp(path.join(tmpdir(), 'offline-documentation-')),
);
const docs = await realpath(options.docs);
const fixtureDir = path.join(artifactDir, '离线 API 文档 large schema');
const fixtureOperation = 'getOfflineCatalogItem:中文';
const fixtureSummary = 'Get offline catalog item';
const keyboardSummary = 'Browse offline inventory';
const keyboardOperation = 'browseOfflineInventory';
const schemaSize = 240;
const exampleValue = '离线商品示例';
const schemaTail = 'Last property in the offline reference';
const viewport = { width: 1440, height: 900 };

function largeContract() {
  const inventory = 'Inventory';
  const catalog = 'Catalog details';
  const list = (operationId, summary) => ({
    get: {
      operationId,
      summary,
      tags: [inventory],
      responses: { 200: { description: 'Inventory found' } },
    },
  });
  const earlierPaths = Array.from({ length: 16 }, (_, index) => [
    `/inventory/collection-${index}`,
    list(`readInventoryCollection${index}`, `Inventory collection ${index}`),
  ]);
  const properties = Array.from({ length: schemaSize }, (_, index) => [
    `field${String(index + 1).padStart(3, '0')}`,
    { type: 'string', description: `Offline schema property ${index + 1}` },
  ]);
  return {
    openapi: '3.1.0',
    info: { title: '离线 API 参考', version: '1.0.0' },
    tags: [{ name: inventory }, { name: catalog }],
    paths: {
      '/inventory': list(keyboardOperation, keyboardSummary),
      ...Object.fromEntries(earlierPaths),
      '/catalog/{itemId}': {
        get: {
          operationId: fixtureOperation,
          summary: fixtureSummary,
          tags: [catalog],
          parameters: [
            {
              name: 'itemId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            200: {
              description: 'Item found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/CatalogItem' },
                  examples: {
                    saved: { $ref: '#/components/examples/SavedItem' },
                  },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        CatalogItem: {
          type: 'object',
          properties: {
            ...Object.fromEntries(properties),
            zzLastField: { type: 'string', description: schemaTail },
          },
        },
      },
      examples: { SavedItem: { value: { field001: exampleValue } } },
    },
  };
}

function findOperation(contract, id) {
  for (const [route, methods] of Object.entries(contract.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (operation?.operationId !== id) continue;
      assert(operation.summary, `Operation ${id} needs a visible summary`);
      return {
        id,
        summary: operation.summary,
        method: method.toUpperCase(),
        route,
      };
    }
  }
  throw new Error(
    `Operation ${id} is absent from the published OpenAPI document`,
  );
}

async function openApiFrom(directory) {
  const html = await readFile(path.join(directory, 'index.html'), 'utf8');
  const embedded = html.match(
    /<script type="application\/json" id="openapi">([\s\S]+?)<\/script>/,
  );
  assert(embedded, `Embedded OpenAPI is missing from ${directory}`);
  return JSON.parse(embedded[1]);
}

async function verifyAssets(directory) {
  const assets = {};
  for (const [name, expected] of Object.entries(scalarAssets.files)) {
    const bytes = await readFile(path.join(directory, name));
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    assert.equal(
      sha256,
      expected,
      `Scalar ${name} differs from the pinned distribution`,
    );
    assets[name] = { bytes: bytes.length, sha256 };
  }
  return assets;
}

function documentationUrl(directory, operation) {
  const url = pathToFileURL(path.join(directory, 'index.html'));
  url.searchParams.set('operation', operation);
  url.searchParams.set('version', 'published');
  return url.href;
}

async function verifyOperation(page, { id, summary, method, route }) {
  const sidebar = page.getByRole('complementary', { name: /^Sidebar for / });
  const activeLink = sidebar
    .getByRole('link', {
      name: `${summary} HTTP Method: ${method}`,
      exact: true,
    })
    .and(sidebar.locator('[aria-current="page"]'));
  await expect(activeLink).toBeVisible();
  const href = await activeLink.getAttribute('href');
  const slug = href.slice(1).split('/').at(-1);
  assert.equal(
    decodeURIComponent(slug.replaceAll('~', '%')),
    `operation-${id}`,
  );
  await expect.poll(() => new URL(page.url()).hash).toBe(href);
  const request = page.getByRole('group', {
    name: `Request (${method.toLowerCase()} ${route})`,
    exact: true,
  });
  const section = page
    .getByRole('region', { name: summary, exact: true })
    .filter({ has: request });
  const heading = section.getByRole('heading', { name: summary, exact: true });
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(request).toBeVisible();
  return {
    id,
    summary,
    method,
    route,
    url: page.url(),
    headingBox: await heading.boundingBox(),
    activeLink: await activeLink.getAttribute('aria-current'),
  };
}

async function screenshot(page, evidence, name) {
  const filename = path.join(artifactDir, `${name}.png`);
  await page.screenshot({ path: filename });
  evidence.screenshots.push(filename);
}

const isRemote = (url) => /^https?:\/\//i.test(url ?? '');
const report = { scalarVersion: scalarAssets.version, viewport, cases: {} };
let browser;

async function checkDocumentation(name, directory, operation, check) {
  const evidence = (report.cases[name] = {
    directory,
    startedUrl: documentationUrl(directory, operation.id),
    assets: await verifyAssets(directory),
    screenshots: [],
    localResponses: [],
    attemptedRemoteRequests: [],
    remoteCspViolations: [],
    failedRequests: [],
    pageErrors: [],
    consoleErrors: [],
  });
  const context = await browser.newContext({
    offline: true,
    colorScheme: 'light',
    viewport,
    serviceWorkers: 'block',
  });
  await context.route(/^https?:\/\//i, (route) =>
    route.abort('internetdisconnected'),
  );
  context.on('request', (request) => {
    if (isRemote(request.url())) {
      evidence.attemptedRemoteRequests.push({
        source: 'Playwright',
        url: request.url(),
      });
    }
  });
  context.on('requestfailed', (request) => {
    evidence.failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText,
    });
  });
  context.on('response', (response) => {
    if (response.url().startsWith('file:')) {
      evidence.localResponses.push({
        url: response.url(),
        status: response.status(),
      });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', (error) => evidence.pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') evidence.consoleErrors.push(message.text());
  });
  const cdp = await context.newCDPSession(page);
  cdp.on('Network.requestWillBeSent', ({ request }) => {
    if (isRemote(request.url)) {
      evidence.attemptedRemoteRequests.push({
        source: 'Chromium',
        url: request.url,
      });
    }
  });
  // CSP can reject a URL before it becomes a Playwright request.
  cdp.on('Audits.issueAdded', ({ issue }) => {
    const violation = issue.details.contentSecurityPolicyIssueDetails;
    if (isRemote(violation?.blockedURL))
      evidence.remoteCspViolations.push(violation);
  });
  try {
    await cdp.send('Network.enable');
    await cdp.send('Audits.enable');
    // Keep navigator.onLine offline across file navigations in Chromium.
    await cdp.send('Network.overrideNetworkState', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
    });
    await page.goto(evidence.startedUrl);
    evidence.navigatorOnline = await page.evaluate(() => navigator.onLine);
    assert.equal(evidence.navigatorOnline, false, 'Chromium must be offline');
    await expect(
      page.getByRole('status').filter({ hasText: '正在查看已发布版本' }),
    ).toBeVisible();
    evidence.selection = await verifyOperation(page, operation);
    await screenshot(page, evidence, `${name}-operation`);
    if (check) await check(page, evidence);
  } catch (error) {
    await screenshot(page, evidence, `${name}-failure`).catch(() => undefined);
    throw error;
  } finally {
    await context.close();
  }
  for (const resource of ['index.html', 'scalar.js', 'reference.js']) {
    assert(
      evidence.localResponses.some(
        ({ url, status }) =>
          new URL(url).pathname.endsWith(`/${resource}`) && status === 200,
      ),
      `${name}: Chromium did not load local ${resource}`,
    );
  }
  assert.deepEqual(
    evidence.attemptedRemoteRequests,
    [],
    `${name}: Chromium attempted remote HTTP(S)`,
  );
  assert.deepEqual(
    evidence.remoteCspViolations,
    [],
    `${name}: CSP blocked a remote HTTP(S) attempt`,
  );
  assert.deepEqual(
    evidence.failedRequests,
    [],
    `${name}: a resource request failed`,
  );
  assert.deepEqual(
    evidence.pageErrors,
    [],
    `${name}: an uncaught exception occurred`,
  );
  assert.deepEqual(
    evidence.consoleErrors,
    [],
    `${name}: renderer console errors`,
  );
}

async function checkLargeContract(page, evidence, contract) {
  assert.match(evidence.startedUrl, /%E7%A6%BB%E7%BA%BF%20API%20/);
  const section = page.getByRole('region', {
    name: fixtureSummary,
    exact: true,
  });
  const responseExample = section.getByRole('region', { name: /^Status: 200/ });
  const code = responseExample.getByRole('code');
  await expect(code).toContainText(exampleValue);
  evidence.example = JSON.parse(await code.innerText());

  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Search', exact: true });
  const search = dialog.getByRole('combobox', { name: 'Enter search query' });
  await expect(search).toBeFocused();
  await search.pressSequentially(keyboardSummary);
  const result = dialog.getByRole('option', {
    name: new RegExp(`Operation: ${keyboardSummary}`),
  });
  await expect(result).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(result).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  evidence.keyboardSelection = await verifyOperation(
    page,
    findOperation(contract, keyboardOperation),
  );
  await expect(
    page.getByRole('button', { name: /^Open Search/ }),
  ).toBeFocused();

  // Return through the keyboard-operable sidebar link before expanding the schema.
  await page
    .getByRole('link', {
      name: `${fixtureSummary} HTTP Method: GET`,
      exact: true,
    })
    .press('Enter');
  await verifyOperation(page, findOperation(contract, fixtureOperation));

  const dark = page.getByRole('button', { name: 'Set dark mode' });
  const light = page.getByRole('button', { name: 'Set light mode' });
  const background = (button) =>
    button.evaluate((element) =>
      getComputedStyle(element)
        .getPropertyValue('--scalar-background-1')
        .trim(),
    );
  evidence.theme = { light: await background(dark) };
  await dark.press('Space');
  await expect(light).toBeVisible();
  evidence.theme.dark = await background(light);
  assert(evidence.theme.light && evidence.theme.dark);
  assert.notEqual(
    evidence.theme.light,
    evidence.theme.dark,
    'Rendered Scalar theme colors must change',
  );
  await screenshot(page, evidence, 'large-dark');

  // The response's expanded schema renders every field. Its separate code preview is truncated.
  await section
    .getByRole('button', { name: /^200 Item found$/i })
    .press('Enter');
  await expect(
    section.getByRole('button', { name: 'CatalogItem', exact: true }),
  ).toBeVisible();
  const schemaFields = section.getByRole('button', {
    name: /^Copy link to field\d{3}$/,
  });
  await expect(schemaFields).toHaveCount(schemaSize);
  const tail = section.getByText(schemaTail, { exact: true });
  await tail.scrollIntoViewIfNeeded();
  await expect(tail).toBeInViewport({ ratio: 1 });
  evidence.schema = {
    name: 'CatalogItem',
    numberedFields: await schemaFields.count(),
    tail: await tail.innerText(),
  };
  await screenshot(page, evidence, 'large-schema-tail');

  const externalLink = page.getByRole('link', {
    name: 'Powered by Scalar',
    exact: true,
  });
  const localUrl = page.url();
  evidence.externalLink = await externalLink.getAttribute('href');
  assert(isRemote(evidence.externalLink));
  await externalLink.click();
  assert.equal(page.url(), localUrl);
  assert.equal(page.context().pages().length, 1);
}

try {
  const published = await openApiFrom(docs);
  const contract = largeContract();
  await assertOpenApiContract(contract);
  const files = createScalarDocumentationProjector()(JSON.stringify(contract));
  await mkdir(fixtureDir);
  await Promise.all(
    Object.entries(files).map(([name, bytes]) =>
      writeFile(path.join(fixtureDir, name), bytes),
    ),
  );
  browser = await chromium.launch({ executablePath: options.browser });
  report.chromiumVersion = browser.version();
  await checkDocumentation(
    'packaged-cli',
    docs,
    findOperation(published, options.operation),
  );
  await checkDocumentation(
    'large',
    fixtureDir,
    findOperation(contract, fixtureOperation),
    (page, evidence) => checkLargeContract(page, evidence, contract),
  );
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.error = error.stack ?? String(error);
  throw error;
} finally {
  try {
    await browser?.close();
  } finally {
    await writeFile(
      path.join(artifactDir, 'evidence.json'),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    console.log(`Offline Chromium evidence: ${artifactDir}`);
  }
}
