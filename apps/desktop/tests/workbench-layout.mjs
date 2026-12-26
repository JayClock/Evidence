import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { copyFixture } from '../scripts/recording/runtime/workspace.mjs';

// Check rendered geometry against the active theme, not the default pixel
// values: sm and md happen to coincide in the first reskin experiment.
export async function checkControl(locator, size, icon = false) {
  const result = await locator.evaluate(
    (el, { size, icon }) => {
      const style = getComputedStyle(el);
      const suffix = size === 'sm' ? '' : `-${size}`;
      const metric = (name) => style.getPropertyValue(`--${name}`).trim();
      const height = metric(`spacing-control${suffix}`);
      return {
        actual: [
          style.height,
          icon ? style.width : style.fontSize,
          style.borderTopLeftRadius,
        ],
        expected: [
          height,
          icon ? height : metric(`text-control${suffix}`),
          size === 'xs' ? '4px' : metric('radius-control'),
        ],
      };
    },
    { size, icon },
  );
  assert.deepEqual(
    result.actual,
    result.expected,
    `${locator}: ${JSON.stringify(result)}`,
  );
  return result.actual;
}

export async function checkStoryDisclosure(page, story) {
  const name = '如果违约或超时';
  const trigger = story.getByRole('button', { name, exact: true });
  const panel = story.getByRole('region', { name, exact: true });
  const colors = async () =>
    trigger.evaluate(async (el) => {
      await Promise.all(
        el.getAnimations().map((animation) => animation.finished),
      );
      const style = getComputedStyle(el);
      const context = document.createElement('canvas').getContext('2d');
      const color = (value) => {
        context.fillStyle = value;
        return context.fillStyle;
      };
      const token = (key) => color(style.getPropertyValue(`--color-${key}`));
      return {
        background: color(style.backgroundColor),
        text: color(style.color),
        hover: token('muted'),
        active: token('accent'),
        primary: token('primary'),
      };
    });
  const closed = await trigger.boundingBox();
  await trigger.hover();
  const hovered = await colors();
  assert.equal(hovered.background, hovered.hover);
  await page.mouse.down();
  try {
    const pressed = await colors();
    assert.equal(pressed.background, pressed.active);
    assert.equal(pressed.text, pressed.primary);
  } finally {
    await page.mouse.up();
  }
  await panel.waitFor();
  await trigger.hover();
  const expanded = await colors();
  assert.equal(expanded.background, expanded.active);
  assert.equal(expanded.text, expanded.primary);
  assert.equal((await trigger.boundingBox()).width, closed.width);
  await trigger.press('Tab');
  await page.keyboard.press('Shift+Tab');
  assert(
    await trigger.evaluate(
      (el) =>
        el.matches(':focus-visible') &&
        getComputedStyle(el).boxShadow !== 'none',
    ),
  );
  await page.keyboard.press('Enter');
  await panel.waitFor({ state: 'hidden' });
}

export async function checkTouchTargets(page, ...groups) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 5,
    });
    await page.waitForFunction(() => matchMedia('(pointer: coarse)').matches);
    for (const group of groups) {
      await group.first().waitFor();
      const targets = await group.evaluateAll((elements) =>
        elements.map((el) => ({
          label: el.innerText,
          height: el.getBoundingClientRect().height,
          clipped: el.scrollWidth > el.clientWidth,
        })),
      );
      assert(targets.length > 0);
      for (const target of targets) {
        assert(target.height >= 34 && !target.clipped, JSON.stringify(target));
      }
    }
  } finally {
    await session.send('Emulation.setTouchEmulationEnabled', {
      enabled: false,
    });
    await session.detach();
  }
}

async function snapshot(page, name) {
  const dir = process.env.EVIDENCE_LAYOUT_SHOTS;
  if (!dir) return;
  await mkdir(dir, { recursive: true });
  await page.screenshot({
    path: path.join(dir, `${name}.png`),
    animations: 'disabled',
    mask: [page.locator('time:visible:not([data-story-field] time)')],
  });
}

async function checkSettings(page, workspace, width, height) {
  await page.getByRole('button', { name: '打开设置' }).click();
  const dialog = page.getByRole('dialog', { name: '设置' });
  const tabs = dialog.getByRole('tablist', { name: '设置分类' });
  await tabs
    .getByRole('tab', {
      name: workspace ? '交付与契约' : 'AI 模型服务',
      selected: true,
    })
    .waitFor();
  assert.equal(await tabs.getByRole('tab').count(), workspace ? 4 : 2);
  const rect = await dialog.boundingBox();
  assert.equal(rect.width, Math.min(960, width - 32));
  assert.equal(rect.height, Math.min(680, height - 32));
  if (workspace) await tabs.getByRole('tab', { name: 'AI 模型服务' }).click();
  await dialog.getByRole('button', { name: '刷新配置' }).waitFor();
  await dialog
    .getByRole('button', { name: '预览 config.json' })
    .waitFor({ state: workspace ? 'visible' : 'detached' });
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
}

export async function checkDraft(dashboard, context) {
  await dashboard.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [900, 600],
    [1024, 680],
  ]) {
    await dashboard.setViewportSize({ width, height });
    const project = dashboard.getByRole('button', { name: '打开本地项目' });
    const draft = dashboard.getByRole('button', { name: '打开草稿' });
    assert(await project.getAttribute('aria-keyshortcuts'));
    assert(await draft.isDisabled());
    const medium = await checkControl(project, 'md');
    await checkControl(draft, 'md');
    const small = await checkControl(
      dashboard.getByRole('button', { name: '选择或拖入文件' }),
      'sm',
    );
    const compact = await checkControl(
      dashboard.getByRole('button', { name: '软件采购开通' }),
      'xs',
    );
    await checkControl(
      dashboard.getByRole('button', { name: '打开设置' }),
      'sm',
      true,
    );
    console.log('Dashboard controls [height, font, radius]', width, {
      compact,
      small,
      medium,
    });
    await snapshot(dashboard, `home-${width}`);
    await checkSettings(dashboard, false, width, height);
  }
  // Keep the isolated dashboard alive for the template smoke below.
  const preference = { name: '打开工作台后关闭首页' };
  await dashboard.getByRole('button', { ...preference, pressed: true }).click();
  const keepOpen = dashboard.getByRole('button', {
    ...preference,
    pressed: false,
  });
  await keepOpen.waitFor();
  const open = dashboard.getByRole('button', { name: '打开草稿' });
  await open.waitFor();
  assert(await open.isDisabled());
  await dashboard.getByRole('button', { name: '软件采购开通' }).click();
  await checkControl(open, 'md');
  const original = await dashboard
    .getByRole('textbox', { name: '业务原文' })
    .inputValue();
  assert(original.length > 0);
  const [draft] = await Promise.all([
    context.waitForEvent('page'),
    open.click(),
  ]);
  await draft.getByRole('button', { name: '保存到本地项目…' }).waitFor();
  await draft.getByText('暂无业务流', { exact: true }).waitFor();
  await draft.waitForFunction(
    (text) => document.querySelector('[data-canvas-composer]')?.value === text,
    original,
  );
  await snapshot(draft, 'unsent-draft');
  await draft.close();
  await keepOpen.click();
  await dashboard
    .getByRole('button', { ...preference, pressed: true })
    .waitFor();
}

async function lensGeometry(review) {
  return review.locator('[data-story-scroll]').evaluate(async (scroller) => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const rows = [...scroller.querySelectorAll('[data-story-step]')];
    const port = scroller.getBoundingClientRect();
    return {
      top: port.top,
      camera: document.querySelector('#workbench-canvas .react-flow__viewport')
        ?.style.transform,
      scroll: scroller.scrollTop,
      headings: rows.map((row) => {
        const heading = row.querySelector('[data-story-step-toggle]');
        return {
          step: row.dataset.storyStepKey,
          open: heading.ariaExpanded,
          top: heading.getBoundingClientRect().top - port.top,
        };
      }),
      active: scroller.querySelector('[aria-current="step"]')?.dataset
        .storyStep,
      field: scroller.querySelector(
        '[data-story-lens="business"] [data-story-field][aria-current="true"]',
      )?.dataset.storyField,
    };
  });
}

// Splitters, the lens radio group and the story tree ignore Shift+D.
export async function switchLensByShortcut(page) {
  await page.locator('[data-workbench-trigger="delivery"]').press('Shift+D');
}

async function checkStoryLenses(page, review, width) {
  const steps = review.locator('[data-story-step-toggle]');
  await steps.nth(6).waitFor();
  assert.equal(await steps.count(), 7);
  for (let i = 0; i < 7; i++) {
    const heading = steps.nth(i);
    if ((await heading.getAttribute('aria-expanded')) !== 'true')
      await heading.press('Enter');
    const receipt = review.locator(
      `[data-story-step="${i + 1}"][aria-current="step"] [data-story-lens="business"]:visible`,
    );
    await receipt.waitFor();
    if (i === 0) {
      const total = receipt.locator('[data-story-field="total_amount_minor"]');
      if (!(await total.isVisible()))
        await receipt.getByRole('button', { name: '展开核对' }).click();
      if ((await total.getAttribute('aria-current')) !== 'true')
        await total
          .getByRole('button', { name: /45\.00/, pressed: false })
          .click();
      await total
        .getByRole('button', { name: /45\.00/, pressed: true })
        .waitFor();
    }
    const before = await lensGeometry(review);
    assert.equal(before.active, String(i + 1));
    assert.equal(before.headings[i].open, 'true');
    if (i === 0) assert.equal(before.field, 'total_amount_minor');
    for (const via of ['button', 'shortcut']) {
      for (const engineering of [true, false]) {
        const toggle = page.getByRole('radio', {
          name: engineering ? '工程视角' : '业务视角',
        });
        if (via === 'button') await toggle.click();
        else await switchLensByShortcut(page);
        const activeLens = engineering ? 'engineering' : 'business';
        await review
          .locator(`[data-story-lens="${activeLens}"]:not([inert])`)
          .waitFor();
        assert.equal(
          await page.locator('[data-story-lens][inert] :focus').count(),
          0,
        );
        const after = await lensGeometry(review);
        assert.deepEqual(
          after,
          before,
          JSON.stringify({ width, i, via, activeLens, before, after }),
        );
        if (engineering && i === 0 && via === 'button')
          await snapshot(page, `contract-${width}`);
      }
    }
  }
  await steps.first().press('Enter');
  console.log(
    'Seven story steps retained their headings, field and reading position',
    width,
  );
}

export async function resizeWorkbench(page, width, height) {
  await page.setViewportSize({ width, height });
  // Let ResizeObserver update both pane defaults before sampling the grid.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}

async function checkGlossaryGeometry(page, glossary, width, height) {
  const box = await glossary.boundingBox();
  assert(box);
  assert(Math.abs(box.width - Math.min(width * 0.94, 1120)) < 1);
  assert.equal(box.height, Math.min(height * 0.8, 720));
  assert(Math.abs(box.x - (width - box.width) / 2) < 1);
  assert(Math.abs(box.y - (height - box.height) / 2) < 1);
  const close = glossary.getByRole('button', { name: '关闭', exact: true });
  await close.click({ trial: true });
  assert(await glossary.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  const search = glossary.getByRole('searchbox', { name: '搜索词典' });
  const input = await search.boundingBox();
  assert(input && input.x >= box.x && input.y >= box.y);
  assert(input.x + input.width <= box.x + box.width + 1);
  return close;
}

function referenceColumns(width) {
  switch (width) {
    case 1180:
      return [254, 596, 330];
    case 1279:
      return [254, 680, 345];
    case 1280:
      return [254, 680, 346];
    case 1440:
      return [274, 777, 389];
    default:
      throw new Error(`Missing reference dimensions at ${width}px`);
  }
}

async function checkInitialReceipt(review) {
  const scroller = review.locator('[data-story-scroll]');
  const port = await scroller.boundingBox();
  const steps = scroller.locator('[data-story-step]');
  const first = await steps.first().boundingBox();
  const next = await steps.nth(1).boundingBox();
  assert.equal(first.width, 687);
  assert.equal(first.y - port.y, 16);
  assert.equal(next.y - (first.y + first.height), 12);
  // Selecting a field adds a source row, so measure the initial receipt first.
  assert(
    Math.abs(port.y + port.height - next.y - 30) < 1,
    JSON.stringify({ port, next }),
  );
  const calculation = steps.first().locator('details').filter({
    hasText: '查看核算依据',
  });
  await calculation.getByText('查看核算依据', { exact: true }).waitFor();
  assert.match(await calculation.textContent(), /3 件.*¥15\.00.*¥45\.00/);
}

export async function checkDirectOrder(editor, context, temp) {
  const sample = await copyFixture(temp, 'commodity-rfp');
  const modelFile = path.join(
    sample,
    '.evidence/model/entities/evidence-contract--commodity-order.json',
  );
  const order = JSON.parse(await readFile(modelFile, 'utf8'));
  const totalField = order.attributes.find(
    ({ name }) => name === 'total_amount_minor',
  );
  const longMeaning = [
    totalField.meaning,
    '直签示例：订单总价由订购数量乘每件单价得出。',
    '经报价签约示例：相同规则适用于不同合同实例，示例值可不同。',
    '接口示例：POST /commodity-orders/{contractId}/payment/confirmation',
    '业务说明：付款申请、支付回执与渠道流水分别提供不同依据。',
  ].join('\n');
  totalField.meaning = longMeaning;
  await writeFile(modelFile, JSON.stringify(order, null, 2) + '\n');
  const [page] = await Promise.all([
    context.waitForEvent('page'),
    editor.evaluate(
      (root) => window.evidenceAPI.projects.openEditorWindow(root),
      sample,
    ),
  ]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  const story = page.getByRole('treeitem', { name: /^主线 · 直接签约/ });
  const rail = page.getByRole('complementary', { name: '业务流' });
  const search = rail.getByRole('searchbox', { name: '搜索流程或步骤' });
  const unready = rail.getByRole('button', { name: '仅未就绪' });
  const type = rail.getByRole('combobox', { name: '流程类型' });
  await checkControl(search, 'md');
  for (const filter of [type, unready])
    assert.equal((await filter.boundingBox()).height, 30);
  await checkControl(
    rail.getByRole('button', { name: '折叠全部' }),
    'xs',
    true,
  );
  await search.fill('no-matching-flow');
  await rail.getByText('没有匹配的业务流').waitFor();
  await search.fill('直接签约');
  await search.press('Tab');
  assert(await type.evaluate((el) => el === document.activeElement));
  await type.press('Tab');
  assert(await unready.evaluate((el) => el === document.activeElement));
  await unready.press('Space');
  await rail.getByRole('button', { name: '仅未就绪', pressed: true }).waitFor();
  await unready.press('Space');
  await rail
    .getByRole('button', { name: '仅未就绪', pressed: false })
    .waitFor();
  await type.press('Enter');
  await page.getByRole('listbox').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('listbox').waitFor({ state: 'hidden' });
  await rail.getByRole('button', { name: '清除筛选' }).click();
  assert.equal(await search.inputValue(), '');
  await rail
    .getByRole('region', { name: '业务故事导航' })
    .getByRole('treeitem', { name: /^主线 · 直接签约/ })
    .click();
  const review = page.getByRole('region', { name: '业务故事', exact: true });
  await review.getByText('直接签约', { exact: true }).first().waitFor();
  await rail
    .getByRole('region', { name: '待确认收件箱' })
    .getByText('暂无待确认项')
    .waitFor();
  const delivery = page
    .getByRole('banner', { name: '工作台顶栏' })
    .getByRole('button', { name: /^交付就绪/ });
  await checkControl(delivery, 'md');
  await review.getByRole('button', { name: '订单总价 ¥45.00' }).waitFor();
  await checkInitialReceipt(review);
  await checkStoryDisclosure(page, review);
  for (const [width, height] of [
    [1440, 900],
    [1180, 760],
    [390, 760],
  ]) {
    await resizeWorkbench(page, width, height);
    const trigger = review.getByRole('button', { name: '故事工具' });
    await trigger.click();
    const menu = page.getByRole('menu');
    await menu.getByRole('menuitem', { name: '双例同屏对照' }).waitFor();
    assert.equal(await menu.getByRole('group').count(), 4);
    const bounds = await menu.boundingBox();
    assert(
      bounds.x >= 0 &&
        bounds.x + bounds.width <= width + 1 &&
        bounds.y + bounds.height <= height + 1,
      JSON.stringify(bounds),
    );
    await snapshot(page, 'tools-' + width);
    await menu.getByRole('menuitem', { name: '双例同屏对照' }).click();
    const comparison = page.getByRole('region', { name: '双例同屏对照' });
    await comparison
      .getByRole('button', { name: '直接签约 · 每件单价 · 查看字段' })
      .waitFor();
    const price = comparison.getByRole('button', {
      name: '经询价报价签约 · 每件单价 · 查看字段',
    });
    assert.match(await price.innerText(), /12\.50/);
    const first = await comparison.getByRole('article').nth(0).boundingBox();
    const second = await comparison.getByRole('article').nth(1).boundingBox();
    if (width >= 1180) {
      assert.equal(first.y, second.y);
      assert(first.x + first.width <= second.x);
    } else {
      assert(first.y + first.height <= second.y);
    }
    await snapshot(page, 'comparison-initial-' + width);
    assert(
      await comparison.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await price.scrollIntoViewIfNeeded();
    await snapshot(page, 'comparison-' + width);
    await comparison.getByRole('button', { name: '返回全景履约故事' }).click();
    await trigger.waitFor();
  }
  for (const width of [1279, 1280, 1359, 1360, 1121, 920, 820, 768, 390, 320]) {
    await resizeWorkbench(page, width, 760);
    await checkStoryLenses(page, review, width);
  }
  const glossary = page.getByRole('dialog', { name: '业务概念词典' });
  for (const [width, height] of [
    [1180, 760],
    [1440, 900],
  ]) {
    await resizeWorkbench(page, width, height);
    const bounds = () =>
      Promise.all(
        ['#flow-navigator', '#workbench-story', '#workbench-canvas'].map((id) =>
          page.locator(id).boundingBox(),
        ),
      );
    const before = await bounds();
    assert.deepEqual(
      before.map((r) => r.width),
      referenceColumns(width),
    );
    const graph = page.locator('#workbench-canvas');
    await graph.getByRole('radio', { name: '当前步骤' }).click();
    const neighbor = graph.getByRole('button', { name: /^定位第 3 步/ });
    await neighbor.waitFor();
    const initial = await lensGeometry(review);
    const canvas = graph.locator('[data-region="canvas-viewport"]');
    const area = await canvas.boundingBox();
    const receipt = graph
      .locator('[data-node-id]')
      .filter({ hasText: '¥45.00' });
    for (const node of [receipt, neighbor]) {
      const rect = await node.boundingBox();
      assert(
        rect.x >= area.x &&
          rect.y >= area.y &&
          rect.x + rect.width <= area.x + area.width &&
          rect.y + rect.height <= area.y + area.height,
        JSON.stringify({ width, area, rect }),
      );
    }
    const camera = () =>
      canvas
        .locator('.react-flow__viewport')
        .evaluate((el) => el.style.transform);
    const initialCamera = await camera();
    await snapshot(page, `direct-${width}`);
    await page.getByRole('radio', { name: '工程视角' }).click();
    await review
      .locator('[data-story-lens="engineering"]:not([inert])')
      .waitFor();
    assert.deepEqual(await lensGeometry(review), initial);
    assert.equal(await camera(), initialCamera);
    await snapshot(page, `engineering-${width}`);
    await page.getByRole('radio', { name: '业务视角' }).click();
    await review.locator('[data-story-lens="business"]:not([inert])').waitFor();
    assert.deepEqual(await lensGeometry(review), initial);
    assert.equal(await camera(), initialCamera);
    await checkStoryLenses(page, review, width);
    assert.deepEqual(await bounds(), before);

    const trigger = graph.getByRole('button', {
      name: '概念词典',
      exact: true,
    });
    await trigger.click();
    await glossary.waitFor();
    const close = await checkGlossaryGeometry(page, glossary, width, height);
    const index = glossary.locator(
      '[data-glossary-index] [data-radix-scroll-area-viewport]',
    );
    const reader = glossary.locator(
      '[data-glossary-reader] [data-radix-scroll-area-viewport]',
    );
    const searchTerm = glossary.getByRole('searchbox', { name: '搜索词典' });
    await searchTerm.fill('total_amount_minor');
    await searchTerm.press('Enter');
    const heading = glossary.getByRole('heading', {
      name: '订单总价',
      exact: true,
    });
    await heading.and(glossary.locator(':focus')).waitFor();
    await glossary
      .getByRole('button', { name: '工程信息', pressed: false })
      .click();
    await reader
      .getByText('order.quantity * order.unit_price_minor', { exact: true })
      .waitFor();
    await reader
      .getByRole('button', {
        name: '查看契约 · POST /commodity-orders',
        exact: true,
      })
      .waitFor();
    const [indexBox, readerBox] = await Promise.all([
      index.boundingBox(),
      reader.boundingBox(),
    ]);
    assert(
      indexBox && readerBox && indexBox.x + indexBox.width <= readerBox.x + 1,
    );
    assert.equal(indexBox.y, readerBox.y);
    await searchTerm.fill('');
    assert(
      await index.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        return el.scrollTop > 0;
      }),
    );
    const indexOffset = await index.evaluate((el) => el.scrollTop);
    const readerScroll = await reader.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return {
        vertical: el.scrollTop,
        horizontal: el.scrollWidth - el.clientWidth,
      };
    });
    assert(readerScroll.vertical > 0 && readerScroll.horizontal <= 1);
    assert.equal(await index.evaluate((el) => el.scrollTop), indexOffset);
    await close.click({ trial: true });
    await snapshot(page, `glossary-${width}`);
    await page.keyboard.press('Escape');
    await glossary.waitFor({ state: 'detached' });
    await trigger.and(graph.locator(':focus')).waitFor();
    assert.deepEqual(await bounds(), before);
  }
  await delivery.click();
  const sheet = page.getByRole('dialog', { name: '交付' });
  await sheet.waitFor();
  await sheet
    .getByRole('region', { name: '交付前检查' })
    .getByText('直接签约', { exact: true })
    .waitFor();
  const browser = sheet.getByRole('region', { name: '故事与接口' });
  await browser.getByRole('radio', { name: '按故事', checked: true }).waitFor();
  assert.equal(await browser.getByLabel('筛选故事').innerText(), '直接签约');
  await browser
    .getByText('订单总价 = 3 件 × ¥15.00 = ¥45.00', { exact: true })
    .waitFor();
  await snapshot(page, 'delivery-1440');
  await sheet
    .getByRole('button', { name: '交付前检查', expanded: true })
    .click();
  await sheet.getByRole('tab', { name: 'OpenAPI 3.1 契约' }).click();
  await browser.getByText('按接口', { exact: true }).click();
  await browser.getByRole('searchbox', { name: '搜索契约' }).fill('支付');
  await browser
    .getByRole('button', {
      name: 'POST /commodity-orders/{contractId}/payment/confirmation',
      exact: true,
    })
    .click();
  await browser
    .getByRole('region', { name: '调用实例' })
    .getByRole('button', {
      name: /^经询价报价签约 .*order-from-quotation#pay$/,
    })
    .click();
  await browser.getByLabel('HAL 响应体').filter({ hasText: '15000' }).waitFor();
  await snapshot(page, 'delivery-openapi-1440');
  await sheet.getByRole('tab', { name: '会话变更' }).click();
  await sheet.getByRole('region', { name: 'API 增量变更' }).waitFor();
  await snapshot(page, 'delivery-diff-1440');
  await sheet.getByRole('tab', { name: 'Bruno 黑盒验收' }).click();
  await sheet.getByRole('list', { name: '验收用例' }).waitFor();
  await snapshot(page, 'delivery-bruno-1440');
  assert.equal(await sheet.getByLabel('验收流程').innerText(), '直接签约');
  const generate = sheet.getByRole('button', { name: 'AI 生成验收场景' });
  assert(
    await generate.evaluate((button) => {
      const rect = button.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
      );
      return button.contains(hit);
    }),
    'Bruno scenario action must be visible above the fold',
  );
  await sheet.getByText('流程与接口详情', { exact: true }).click();
  const routes = sheet.getByRole('tab', { name: '按接口浏览' });
  const focus = sheet.getByRole('button', { name: '定位到画布实体' });
  // The preflight panel can put the selected route below the fold. A
  // visible locator alone does not mean it appears in the viewport.
  await focus.scrollIntoViewIfNeeded();
  await checkControl(focus, 'xs');
  await snapshot(page, 'bruno-route');
  await sheet.getByRole('tab', { name: /^异常校验/ }).click();
  await focus.waitFor({ state: 'detached' });
  await sheet
    .getByRole('region', { name: '自动派生校验清单' })
    .scrollIntoViewIfNeeded();
  await snapshot(page, 'bruno-checks');
  await routes.click();
  await focus.click();
  await sheet.waitFor({ state: 'detached' });
  await story.click();
  await switchLensByShortcut(page);
  await review.getByRole('region', { name: '工程契约 X 光' }).first().waitFor();
  await review.getByRole('button', { name: '故事工具' }).click();
  await page.getByRole('menuitem', { name: '链式联调' }).click();
  const chain = page.getByRole('dialog', { name: '链式联调' });
  await chain.getByRole('tab', { name: '正向联调', selected: true }).waitFor();
  await chain.getByRole('button', { name: '关闭', exact: true }).click();
  await chain.waitFor({ state: 'detached' });
  await page.getByRole('radio', { name: '业务视角' }).click();
  await checkEngineeringJourney(page, review, rail, delivery);
  // A shorter viewport keeps the final row outside TanStack's overscan range.
  await resizeWorkbench(page, 1180, 650);
  await page.keyboard.press('ControlOrMeta+1');
  await glossary.getByRole('radio', { name: '列表', exact: true }).click();
  const viewport = glossary.locator('[data-glossary-list-scroll]');
  const table = glossary.getByRole('table', { name: '业务对象列表' });
  const lastIndex = await table.getAttribute('aria-rowcount');
  assert.equal(lastIndex, '24'); // Header plus the 23 exportable objects.
  const lastRow = table.locator(
    `[data-glossary-row][aria-rowindex="${lastIndex}"]`,
  );
  await lastRow.waitFor({ state: 'detached' });
  await viewport.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const rowId = await lastRow.getAttribute('data-glossary-row');
  assert(rowId && (await viewport.evaluate((el) => el.scrollTop > 0)));
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    glossary.getByRole('button', { name: '导出 CSV' }).click(),
  ]);
  const csv = await readFile(await download.path(), 'utf8');
  const rows = [...csv.matchAll(/\r\n"([a-f\d-]{36})",/g)].map(([, id]) => id);
  assert.equal(new Set(rows).size, 23);
  assert.equal(rows.at(-1), rowId);
  assert.equal(rows.length, 23);
  await lastRow.getByRole('button', { name: /^在画布定位 / }).click();
  const located = page.locator(
    `[data-node-id="${rowId}"][aria-pressed="true"]`,
  );
  await located.and(page.locator(':focus')).waitFor();
  await page.getByRole('button', { name: '返回概念词典' }).click();
  await lastRow.and(glossary.locator(':focus')).waitFor();
  assert.equal(await lastRow.getAttribute('data-glossary-row'), rowId);
  assert(
    await lastRow.evaluate((row) => {
      const bounds = row.getBoundingClientRect();
      const container = row
        .closest('[data-glossary-list-scroll]')
        .getBoundingClientRect();
      const header = row.closest('table').tHead.getBoundingClientRect();
      return (
        bounds.top >= Math.max(container.top, header.bottom) - 1 &&
        bounds.bottom <= container.bottom + 1
      );
    }),
  );
  await snapshot(page, 'glossary-list-restored');
  await page.keyboard.press('Escape');
  await glossary.waitFor({ state: 'detached' });
  await page.close();
}

async function checkChainSplit(page, chain) {
  const divider = chain.getByRole('separator', {
    name: '调整请求和响应面板高度',
  });
  const ratio = () => divider.getAttribute('aria-valuetext');
  const original = '请求 45%，响应 55%';
  await divider.dblclick();
  assert.equal(await ratio(), original);
  const before = await divider.boundingBox();
  await divider.press('ArrowDown');
  const after = await divider.boundingBox();
  assert(after.y > before.y);
  assert.notEqual(await ratio(), original);
  const x = after.x + after.width / 2;
  const y = after.y + after.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 32, { steps: 4 });
  await page.mouse.up();
  assert((await divider.boundingBox()).y < after.y);
  await divider.dblclick();
  assert.equal(await ratio(), original);
  // Exercise the fallback without accessing the host clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('clipboard denied');
        },
      },
    });
  });
  try {
    await chain.getByRole('button', { name: '复制请求体' }).click();
    await page
      .getByText('未能写入剪贴板，可选中文本手动复制。', { exact: true })
      .waitFor();
  } finally {
    await page.evaluate(() => Reflect.deleteProperty(navigator, 'clipboard'));
  }
}

async function checkEngineeringJourney(page, review, rail, delivery) {
  const search = rail.getByRole('searchbox', { name: '搜索流程或步骤' });
  await search.fill('total_amount_minor');
  await rail
    .getByRole('region', { name: '直接签约', exact: true })
    .getByRole('button', { name: /^订单总价 total_amount_minor/ })
    .click();
  const total = review.locator(
    '[data-story-field="total_amount_minor"][aria-current="true"]',
  );
  await total.getByRole('button', { name: /45\.00/, pressed: true }).waitFor();
  await review.getByRole('button', { name: '追溯字段' }).click();
  const contract = review.getByRole('region', { name: '工程契约 X 光' });
  await contract
    .getByRole('row')
    .filter({ hasText: 'total_amount_minor' })
    .filter({ hasText: '4500' })
    .waitFor();
  assert.match(
    await contract
      .getByRole('textbox', { name: '订单总价的计算公式' })
      .textContent(),
    /order\.quantity \* order\.unit_price_minor/,
  );
  await contract.getByRole('button', { name: '请求与响应' }).click();
  const chain = page.getByRole('dialog', { name: '链式联调' });
  const example = chain.getByRole('region', { name: '请求与响应示例' });
  await example.getByText(/示例 · 未执行/).waitFor();
  const expected = { sku: 'cotton-01', quantity: 3, unit_price_minor: 1500 };
  assert.deepEqual(
    JSON.parse(
      await example.getByLabel('请求体 JSON', { exact: true }).textContent(),
    ),
    expected,
  );
  await example.getByRole('button', { name: '正向联调' }).click();
  // Never run a request until the UI confirms the bundled Stub is active.
  await chain
    .getByRole('button', { name: '配置联调环境：内置 Stub' })
    .waitFor();
  const body = chain.getByLabel('请求体 JSON', { exact: true });
  await body.waitFor();
  assert.deepEqual(JSON.parse(await body.textContent()), expected);
  await snapshot(page, 'debug-1440');
  await checkChainSplit(page, chain);
  await chain.getByTitle('运行当前步骤', { exact: false }).click();
  await chain.getByText(/^201 · /).waitFor();
  await chain.getByText('OpenAPI 3.1 · 通过', { exact: true }).waitFor();
  const response = chain.getByRole('tablist', { name: '响应' });
  const assertions = await response
    .getByRole('tab', { name: /断言与漂移/ })
    .innerText();
  assert.match(assertions, /([1-9]\d*)\/\1$/);
  await snapshot(page, 'debug-executed-1440');
  await response.getByRole('tab', { name: /捕获变量 \([1-9]\d*\)/ }).waitFor();
  await chain.getByRole('tab', { name: /负向用例/ }).click();
  await chain.getByRole('radio', { name: '仅失败' }).waitFor();
  const negative = chain
    .getByRole('listitem')
    .filter({ hasText: '提交只读字段「total_amount_minor」' });
  await negative.getByRole('button', { name: /^运行：/ }).click();
  const passed = negative.getByRole('button', { name: /自动派生 通过/ });
  await passed.waitFor();
  if ((await passed.getAttribute('aria-expanded')) !== 'true')
    await passed.click();
  await negative
    .getByRole('status')
    .filter({ hasText: /422 · .*验收通过/ })
    .waitFor();
  const problem = JSON.parse(
    await negative.getByLabel('响应体 JSON', { exact: true }).textContent(),
  );
  assert.equal(problem.code, 'input.forbiddenField');
  assert.equal(problem.errors[0].pointer, '/total_amount_minor');
  await chain.getByRole('tab', { name: '正向联调' }).click();
  await response.getByRole('tab', { name: '步骤回执' }).click();
  const receipts = chain.getByRole('table', { name: '步骤回执' });
  await checkTouchTargets(
    page,
    chain.getByLabel('筛选步骤回执').locator('button'),
  );
  await receipts
    .getByRole('row')
    .filter({ hasText: 'POST /commodity-orders' })
    .filter({ hasText: '通过' })
    .filter({ hasText: '201' })
    .waitFor();
  await chain.getByRole('button', { name: '关闭', exact: true }).click();
  await chain.waitFor({ state: 'detached' });
  await delivery.click();
  const hub = page.getByRole('dialog', { name: '交付' });
  await hub.getByRole('region', { name: '交付前检查' }).waitFor();
  await hub.getByRole('tab', { name: 'Bruno 黑盒验收' }).click();
  const summary = hub.locator('summary').filter({ hasText: /Bruno 验收用例/ });
  if (!(await summary.evaluate((el) => el.closest('details').open)))
    await summary.click();
  await hub.getByRole('radio', { name: /^正向 ·/ }).click();
  await hub.getByRole('combobox', { name: '验收流程' }).click();
  await page.getByRole('option', { name: '直接签约', exact: true }).click();
  const order = hub
    .getByRole('list', { name: '验收用例' })
    .getByRole('button', { name: /商品订单合同/ })
    .first();
  await order.click();
  await hub.getByRole('button', { name: '打开联调', exact: true }).click();
  await chain.getByRole('tab', { name: '正向联调', selected: true }).waitFor();
  assert.match(
    await chain.getByRole('combobox', { name: '联调业务流' }).innerText(),
    /直接签约/,
  );
  assert.match(
    await chain.getByRole('combobox', { name: '联调步骤' }).innerText(),
    /商品订单合同/,
  );
  for (const [width, height] of [
    [1180, 760],
    [390, 760],
    [1440, 900],
  ]) {
    await resizeWorkbench(page, width, height);
    const bounds = await chain.boundingBox();
    assert(
      Math.abs(bounds.width - Math.min(width * 0.94, 760)) < 2,
      JSON.stringify(bounds),
    );
    for (const name of ['返回 Bruno 验收', '重置会话', '复制响应体']) {
      const action = chain.getByRole('button', { name, exact: true });
      await action.click({ trial: true });
      const button = await action.boundingBox();
      assert(
        button.x >= bounds.x && button.x + button.width <= width + 1,
        JSON.stringify({ name, button, width }),
      );
    }
    assert(
      await chain.evaluate(
        (drawer) => drawer.scrollWidth <= drawer.clientWidth + 1,
      ),
    );
    await snapshot(page, 'chain-return-' + width);
  }
  await chain.getByRole('button', { name: '返回 Bruno 验收' }).click();
  await hub
    .getByRole('tab', { name: 'Bruno 黑盒验收', selected: true })
    .waitFor();
  await page.keyboard.press('Escape');
  await hub.waitFor({ state: 'detached' });
  await contract
    .getByRole('button', { name: '在业务凭证查看 total_amount_minor' })
    .click();
  await total.getByRole('button', { name: /45\.00/, pressed: true }).waitFor();
  console.log(
    'Traced the order total through the contract, Stub 201 and 422, receipts and Bruno back to the same field',
  );
}

export async function openChainCommand(editor) {
  await editor.keyboard.press('ControlOrMeta+K');
  const commands = editor.getByRole('dialog', { name: '快速命令' });
  await commands.getByRole('combobox').fill('打开链式联调');
  await commands.getByRole('option', { name: /打开链式联调/ }).click();
  await commands.waitFor({ state: 'detached' });
}

export async function checkBreakpoints(editor) {
  await editor.emulateMedia({ reducedMotion: 'reduce' });
  const panes = ['#flow-navigator', '#workbench-story', '#workbench-canvas'];
  const bounds = () =>
    Promise.all(panes.map((id) => editor.locator(id).boundingBox()));
  const sheet = editor.locator('[data-workbench-delivery]');
  for (const [width, height] of [
    [1440, 900],
    [1180, 760],
    [1279, 760],
    [1280, 760],
  ]) {
    await resizeWorkbench(editor, width, height);
    const before = await bounds();
    assert.deepEqual(
      before.map((r) => r.width),
      referenceColumns(width),
    );
    for (const checked of [true, false]) {
      await editor.keyboard.press('Shift+D');
      await editor.getByRole('radio', { name: '工程视角', checked }).waitFor();
      assert.deepEqual(await bounds(), before);
    }
    const trigger = editor.locator('[data-workbench-trigger="delivery"]');
    await trigger.focus();
    await editor.keyboard.press('ControlOrMeta+E');
    await sheet.waitFor();
    await sheet
      .getByRole('button', { name: '交付前检查', expanded: true })
      .waitFor();
    const box = await sheet.boundingBox();
    assert.equal(box.width, Math.min(width - 32, 1180));
    const selected = sheet
      .getByRole('tablist', { name: '交付视图' })
      .getByRole('tab', { selected: true });
    const artifact = await selected.innerText();
    await sheet
      .getByRole('tabpanel', { name: artifact, exact: true })
      .waitFor();
    assert.equal(box.x, (width - box.width) / 2);
    assert(
      Math.abs(box.y - (height - box.height) / 2) < 1,
      JSON.stringify(box),
    );
    await sheet.getByRole('tab', { name: 'OpenAPI 3.1 契约' }).click();
    await sheet.getByRole('region', { name: '故事与接口' }).waitFor();
    await sheet
      .getByRole('button', { name: '交付前检查', expanded: false })
      .waitFor();
    const detail = await sheet.boundingBox();
    assert.equal(detail.width, box.width);
    assert(detail.height <= height - 32);
    await editor.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached' });
    await editor.waitForFunction(() =>
      document.activeElement?.matches('[data-workbench-trigger="delivery"]'),
    );
    if (width === 1180 || width === 1440) {
      const glossary = editor.getByRole('dialog', { name: '业务概念词典' });
      const glossaryTrigger = editor.getByRole('button', {
        name: '概念词典',
        exact: true,
      });
      await glossaryTrigger.focus();
      await editor.keyboard.press('ControlOrMeta+1');
      await glossary.waitFor();
      await checkGlossaryGeometry(editor, glossary, width, height);
      await editor.keyboard.press('Escape');
      await glossary.waitFor({ state: 'detached' });
      await glossaryTrigger.and(editor.locator(':focus')).waitFor();
      await checkSettings(editor, true, width, height);
    }
  }
  const button = (name) => editor.getByRole('button', { name, exact: true });
  for (const width of [1179, 1121, 1024, 920, 820, 768, 390, 320]) {
    await resizeWorkbench(editor, width, 760);
    await button('展开伴随图').waitFor();
    if (width < 920) {
      await button('展开流程导航').click();
      await button('关闭临时导航').waitFor();
      await editor.keyboard.press('Escape');
      await button('展开流程导航').waitFor();
    }
    await button('展开伴随图').click();
    await button('关闭临时伴随图').waitFor();
    await editor.keyboard.press('Escape');
    await button('展开伴随图').waitFor();
    const railWidth = width < 920 ? 0 : 254;
    assert.deepEqual(
      (await bounds()).map((box) => box.width),
      [railWidth, width - railWidth, 0],
    );
    const lens = await editor
      .getByRole('radiogroup', { name: '工作台视角' })
      .boundingBox();
    const delivery = await editor
      .locator('[data-workbench-trigger="delivery"]')
      .boundingBox();
    assert(
      lens.x + lens.width <= delivery.x,
      JSON.stringify({ width, lens, delivery }),
    );
    const obscured = await editor
      .getByRole('banner', { name: '工作台顶栏' })
      .locator('button:visible')
      .evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const box = button.getBoundingClientRect();
            return !button.contains(
              document.elementFromPoint(
                box.x + box.width / 2,
                box.y + box.height / 2,
              ),
            );
          })
          .map((button) => button.getAttribute('aria-label') ?? button.title),
      );
    assert.deepEqual(obscured, [], 'Obscured header controls at ' + width);
    await snapshot(editor, `compact-${width}`);
  }
  await resizeWorkbench(editor, 1360, 760);
  await editor.getByRole('button', { name: '收起流程导航' }).waitFor();
  await editor.keyboard.press('Shift+D');
  const chain = editor.locator('[data-workbench-chain-debug]');
  for (const width of [1360, 1359]) {
    await resizeWorkbench(editor, width, 760);
    await openChainCommand(editor);
    await chain.waitFor();
    const rect = await chain.boundingBox();
    assert.equal(rect.y, 56);
    assert.equal(rect.width, 760);
    const expectedRail = width === 1359 ? 0 : 258;
    await editor.waitForFunction(
      (w) =>
        document.querySelector('#flow-navigator').getBoundingClientRect()
          .width === w,
      expectedRail,
    );
    await editor.keyboard.press('Escape');
    await chain.waitFor({ state: 'detached' });
    assert.equal((await bounds())[0].width, expectedRail);
  }
  await editor.getByRole('button', { name: '展开流程导航' }).click();
  await editor.getByRole('button', { name: '收起流程导航' }).waitFor();
}

export async function checkQuestions(editor, context, temp, requests) {
  const sample = await copyFixture(temp, 'commodity-rfp');
  const [page] = await Promise.all([
    context.waitForEvent('page'),
    editor.evaluate(
      (root) => window.evidenceAPI.projects.openEditorWindow(root),
      sample,
    ),
  ]);
  page.setDefaultTimeout(8000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await resizeWorkbench(page, 1440, 900);
  await page
    .getByRole('treeitem', { name: /^主线 · 直接签约/ })
    .first()
    .click();
  const review = page.getByRole('region', { name: '业务故事', exact: true });
  await review.getByRole('button', { name: '订单总价 ¥45.00' }).waitFor();
  const input = page.getByRole('textbox', { name: '业务场景' });
  const questions = page.getByRole('group', { name: '建议问题' });
  const thread = page.getByRole('region', { name: '画布 AI 对话' });
  const readOnly = page
    .getByRole('radiogroup', { name: '对话模式' })
    .getByRole('radio', { name: '只读提问', checked: true });
  await page.keyboard.press('ControlOrMeta+L');
  await questions.waitFor();
  assert((await questions.getByRole('button').count()) <= 3);
  for (const width of [1440, 1180, 1279, 1280, 1359, 1360, 820, 390, 320]) {
    await resizeWorkbench(page, width, width === 1440 ? 900 : 760);
    const before = await lensGeometry(review);
    const position = await input.boundingBox();
    await input.fill('草稿');
    await questions.waitFor({ state: 'hidden' });
    assert.deepEqual(await lensGeometry(review), before);
    assert.deepEqual(
      await input.boundingBox(),
      position,
      `${width}px with a draft`,
    );
    await input.fill('');
    await questions.waitFor();
    assert.deepEqual(await lensGeometry(review), before);
    assert.deepEqual(
      await input.boundingBox(),
      position,
      `${width}px after clearing`,
    );
    await snapshot(page, 'questions-' + width);
  }
  const singleLine = await input.boundingBox();
  await input.fill('第一行\n第二行');
  assert((await input.boundingBox()).height > singleLine.height);
  await input.fill('');
  await questions.waitFor();
  assert.deepEqual(await input.boundingBox(), singleLine);
  await resizeWorkbench(page, 1440, 900);
  const layout = await lensGeometry(review);
  await input.focus();
  const ime = await context.newCDPSession(page);
  await ime.send('Input.imeSetComposition', {
    text: '单价',
    selectionStart: 2,
    selectionEnd: 2,
  });
  await questions.waitFor({ state: 'hidden' });
  assert.equal(await input.inputValue(), '单价');
  await ime.send('Input.imeSetComposition', {
    text: '',
    selectionStart: 0,
    selectionEnd: 0,
  });
  await ime.detach();
  await questions.waitFor();
  await questions
    .getByRole('button', { name: '这些字段来自哪里？' })
    .press('Enter');
  const next = questions.getByRole('button', {
    name: '如果买 5 件，总价是多少？',
  });
  await next.waitFor();
  await readOnly.waitFor();
  assert.equal(await thread.getByText(/evidence-story|followUps/).count(), 0);
  assert.equal(
    await input.getAttribute('placeholder'),
    '询问本步凭证、规则或依据…',
  );
  const viewport = thread.locator('[data-slot="aui_thread-viewport"]');
  await viewport.evaluate((node) => {
    node.scrollTop = 90;
  });
  await input.fill('单价草稿');
  await questions.waitFor({ state: 'hidden' });
  assert.equal(await viewport.evaluate((node) => node.scrollTop), 90);
  await page.getByRole('button', { name: '选择讨论对象' }).click();
  await page.getByRole('menuitem', { name: '订单总价', exact: true }).click();
  await page.getByRole('button', { name: '退出审阅讨论' }).waitFor();
  assert.equal(await input.inputValue(), '');
  await viewport.evaluate((node) => {
    node.scrollTop = 0;
  });
  await page.getByRole('button', { name: '最近对话' }).click();
  await page.getByRole('menuitem', { name: /单价草稿/ }).click();
  await readOnly.waitFor();
  assert.equal(await input.inputValue(), '单价草稿');
  assert.equal(await viewport.evaluate((node) => node.scrollTop), 90);
  await input.fill('');
  await next.waitFor();
  await next.press('Shift+Tab');
  assert.equal(
    await page.evaluate(() => document.activeElement?.textContent),
    '单价来自哪张凭证？',
  );
  await snapshot(page, 'follow-ups');
  await next.click();
  await thread.getByText(/假设单价不变.*75.00/).waitFor();
  await thread
    .getByRole('button', { name: '第 1 步 · 订单总价' })
    .nth(1)
    .waitFor();
  // A streaming reply can render the receipt before its follow-ups and save settle.
  await page.getByRole('button', { name: '发送问题' }).waitFor();
  assert.equal(await questions.count(), 0);
  assert.deepEqual(await lensGeometry(review), layout);
  assert.deepEqual(requests, [
    { hypothetical: false, readOnly: true, prior: false },
    { hypothetical: true, readOnly: true, prior: true },
  ]);
  await page.keyboard.press('Escape');
  await thread.waitFor({ state: 'hidden' });
  await page
    .getByRole('banner', { name: '工作台顶栏' })
    .getByRole('status')
    .waitFor({ state: 'detached' });
  await Promise.all([
    page.waitForEvent('close'),
    page.close({ runBeforeUnload: true }),
  ]);
  await editor.bringToFront();
  console.log(
    'Conversation passed at nine widths, two read-only requests, no layout shift or repeated questions',
  );
}
