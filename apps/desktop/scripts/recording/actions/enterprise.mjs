import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { focusStep, waitForStory } from './story.mjs';
export { cuesFor } from './enterprise-cues.mjs';

const parents = {
  'bank-borrowing.receipt': '银行借款约定',
  'bridge-financing.draw': '临时银行借款约定',
  'bridge-financing.materials': '原料赊购约定',
  'bridge-financing.payroll': '薪酬约定',
  'bridge-financing.arrears': '整批设备销售约定',
  'bridge-financing': '临时银行借款约定',
  'debt-and-dividend.debt-due': '利润分配约定',
  'debt-and-dividend.no-resolution': '利润分配约定',
  'equipment-sales.accepted-delivery': '整批设备销售约定',
  'full-payment': '整批设备销售约定',
};

export function sourceFor(d, story, ids, kind) {
  const types = Object.fromEntries(
    ids.map((value) => {
      const id = value.toLowerCase();
      return [
        id,
        /^a[2-6]$/.test(id) ? 'ledger' : id === 'e5' ? 'http' : 'desktop',
      ];
    }),
  );
  d.manifest.source = {
    task: 'R3',
    evidence: ids.map((id) => id.toUpperCase()),
    story,
    target: [kind],
    types,
  };
}

export async function ready(d) {
  const status = d.story
    .getByRole('status')
    .filter({ hasText: /示例就绪|分析失败/ });
  await status.waitFor({ timeout: 60000 });
  const text = await status.innerText();
  assert.match(text, /示例就绪\s*([1-9]\d*)\/\1\s*步/, text);
  return text;
}

async function synchronized(d) {
  await d.check('交付中心已同步', async () => {
    await d.click(d.page.locator('[data-workbench-trigger="delivery"]'));
    const status = d.page.getByRole('button', { name: /^交付状态，/ });
    await status.waitFor({ timeout: 30000 });
    try {
      await status.filter({ hasText: '已同步' }).waitFor({ timeout: 210000 });
    } catch (error) {
      if (await status.isVisible())
        throw new Error(`交付未同步：${await status.innerText()}`, {
          cause: error,
        });
      throw error;
    }
    const text = await status.innerText();
    await d.page.keyboard.press('Escape');
    await status.waitFor({ state: 'hidden' });
    return text;
  });
}

export async function openFlow(d, id, title) {
  const rail = d.page.getByRole('complementary', { name: '业务流' });
  const agreement = parents[id];
  if (agreement) {
    const group = rail.getByRole('button', {
      name: new RegExp(`^${agreement} [0-9]+$`),
    });
    if ((await group.getAttribute('aria-expanded')) !== 'true')
      await d.click(group);
    const item = rail.getByRole('treeitem', { name: ` · ${title} · ` });
    await d.click(item);
  } else
    await d.click(
      rail.getByRole('button', { name: new RegExp(`^${title} [0-9]+ 幕$`) }),
    );
  await waitForStory(d, id, title);
  await d.check(title, () => ready(d));
  // The initial editor shell can appear before the selected story is projected.
  // Only open the delivery center after that first projection, outside footage.
  if (!d.manifest.synchronizedAt) {
    await synchronized(d);
    d.manifest.synchronizedAt = new Date().toISOString();
  }
}

export async function sheet(d, ref) {
  const story = d.story.locator(`[data-story-step-key="${ref}"]`);
  const name = await story
    .locator('[data-story-step-toggle]')
    .getAttribute('aria-label');
  assert(name, ref);
  await focusStep({ story }, name);
  const card = story.getByRole('article', { name: '业务单据' });
  await card.waitFor();
  return card;
}

export async function expand(card) {
  const toggle = card.getByRole('button', { name: '展开核对', exact: true });
  if (await toggle.isVisible()) {
    // Center the receipt inside its scroll pane first. Clicking a disclosure
    // during row expansion can scroll the entire Electron document instead.
    await card.scrollIntoViewIfNeeded();
    await toggle.scrollIntoViewIfNeeded();
    await toggle.press('Enter');
  }
  await card
    .getByRole('button', { name: '收起', exact: true, expanded: true })
    .waitFor();
}

// Find fields independently of their values, including when a number changes.
export async function fields(card, expected) {
  const observed = {};
  for (const [label, value] of Object.entries(expected)) {
    const field = card.getByRole('button', {
      name: new RegExp('^' + label + ' '),
    });
    await field.scrollIntoViewIfNeeded();
    const actual = await field.innerText();
    assert.equal(
      actual,
      String(value),
      `${label}: expected ${value}, actual ${actual}`,
    );
    observed[label] = actual;
  }
  return observed;
}

export function caseURL(kind, env = process.env) {
  const key =
    kind === 'accounting'
      ? 'EVIDENCE_DEMO_ACCOUNTING_URL'
      : 'EVIDENCE_DEMO_HTTP_URL';
  assert(env[key], `Provide ${key}`);
  const url = new URL(env[key]);
  assert(
    url.protocol === 'http:' &&
      url.hostname === '127.0.0.1' &&
      url.port &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash,
    `Expected an explicit local ${key} without credentials or query`,
  );
  return url;
}

export async function withCasePage(d, kind, action) {
  const url = caseURL(kind);
  const desktop = d.page;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
    });
    let blocked = false;
    await context.route('**/*', async (route) => {
      const request = route.request();
      if (
        new URL(request.url()).origin === url.origin &&
        ['document', 'stylesheet'].includes(request.resourceType())
      ) {
        const response = await route.fetch({ maxRedirects: 0, timeout: 15000 });
        const headers = response.headers();
        if (
          response.ok() &&
          (request.resourceType() === 'stylesheet' ||
            (headers['x-evidence-case-commit'] === d.manifest.caseCommit &&
              headers['x-evidence-plan-digest'] ===
                `sha256:${d.manifest.planDigest}`))
        ) {
          // Disable site scripts without disabling the isolated CDP observers.
          headers['content-security-policy'] =
            "default-src 'none'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
          return route.fulfill({ response, headers });
        }
      }
      blocked = true;
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const response = await page.goto(url.href);
    assert.equal(response?.status(), 200);
    assert.equal(page.url(), url.href);
    await page.bringToFront();
    d.page = page;
    await action(page);
    assert(
      !blocked && new URL(page.url()).origin === url.origin,
      'Unexpected case page resource',
    );
  } finally {
    d.page = desktop;
    await browser.close();
    await desktop.bringToFront();
  }
}
