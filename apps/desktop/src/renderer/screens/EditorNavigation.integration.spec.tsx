import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterAll, assert, beforeAll, describe, expect, it, vi } from 'vitest';
import { previewDelivery as livePreviewOf } from '@evidence/runtime';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { EditorScreen } from './EditorScreen';
import { loadStoryLensScenario } from '../../../tests/fixtures/storyLensCutover';
import { repeatedStoryDelivery } from '../../../tests/fixtures/repeatedStoryDelivery';
import {
  closeWorkbenchDialog,
  createReadyChainStoryFixture,
  deferred,
  findGlossary,
  openGlossaryList,
  readyCanvas,
  readyProject,
  selectStoryTool,
  selectWorkbenchTab,
} from '../../../tests/editorScreenFixture';

describe('EditorScreen stage navigation', () => {
  // The object list is virtualized. A viewport shim lets jsdom render rows for
  // interaction tests. Packaged smoke covers geometry in Electron.
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      value: 640,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      value: 1200,
    });
  });

  afterAll(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  });

  it('opens permissions only for the chosen read story without changing roles', async () => {
    const model = createReadyChainStoryFixture();
    const api = readyProject(model);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
      }),
    );
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    const reads = within(
      await screen.findByRole('region', { name: '查阅故事' }),
    );
    const title = model.readStories[0]!.title;
    fireEvent.keyDown(
      reads.getByRole('button', { name: title + ' · 故事工具' }),
      { key: 'Enter' },
    );
    const menu = within(await screen.findByRole('menu'));
    expect(menu.getAllByRole('menuitem')).toHaveLength(1);
    fireEvent.click(menu.getByRole('menuitem', { name: '查阅权限' }));
    const panel = within(
      await screen.findByRole('dialog', { name: '查阅权限' }),
    );
    expect(panel.getByRole('heading', { name: title })).toBeVisible();
    expect(panel.queryByRole('checkbox')).toBeNull();
    const edit = await panel.findAllByRole('button', {
      name: '在交付中心编辑权限',
    });
    fireEvent.click(edit[0]!);
    const delivery = within(
      await screen.findByRole('dialog', { name: '交付中心' }),
    );
    expect(
      await delivery.findByRole('group', { name: /查阅权限 ·/ }),
    ).toBeVisible();
    expect(delivery.queryByText('指定的契约目标已失效。')).toBeNull();
    expect(api.calls.persistence).toHaveLength(0);
    expect(api.calls.prompt).toHaveLength(0);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('returns from a receipt source to the same field without writing or invoking HTTP', async () => {
    const api = readyProject(createReadyChainStoryFixture());
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    await screen.findByRole('region', { name: '业务故事' });
    await selectStoryTool('字段审阅');
    const fields = within(
      await screen.findByRole('dialog', { name: '字段审阅' }),
    );
    const field = fields.getAllByRole('button', { name: /^审阅字段 / })[0]!;
    const name = field.getAttribute('aria-label')!;
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '查看字段来源' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '返回字段审阅' }),
    );
    const restored = await screen.findByRole('button', { name });
    await waitFor(() => expect(restored).toHaveFocus());
    expect(restored).toHaveAttribute('aria-current', 'true');
    expect(api.calls.persistence).toHaveLength(0);
    expect(api.calls.prompt).toHaveLength(0);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('U1 keeps draft and rejected material with the actual canvas object', async () => {
    const api = readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const agreement = await screen.findByRole('button', {
      name: /^采购协议（/,
    });
    const request = screen.getByRole('button', { name: /^交付请求（/ });
    const composer = within(screen.getByRole('region', { name: 'AI 指令' }));
    const input = composer.getByRole('textbox', { name: '业务场景' });
    const send = composer.getByRole('button', { name: '发送建模请求' });
    const reject = (name: string) => {
      fireEvent.drop(input, {
        dataTransfer: {
          files: [new File(['合同'], name, { type: 'application/pdf' })],
          types: ['Files'],
        },
      });
      expect(composer.getByRole('alert')).toHaveTextContent(
        '当前对话无法发送附件',
      );
      expect(send).toBeDisabled();
    };
    fireEvent.change(input, { target: { value: '全局草稿' } });
    fireEvent.click(agreement);
    expect(agreement).toHaveAttribute('aria-pressed', 'true');
    expect(input).toHaveValue('');
    fireEvent.change(input, { target: { value: '采购协议草稿' } });
    reject('agreement.pdf');

    fireEvent.click(request);
    expect(request).toHaveAttribute('aria-pressed', 'true');
    expect(input).toHaveValue('');
    expect(composer.queryByRole('alert')).toBeNull();
    fireEvent.change(input, { target: { value: '交付请求草稿' } });
    expect(send).toBeEnabled();
    reject('request.pdf');
    fireEvent.click(composer.getByRole('button', { name: '忽略附件' }));
    expect(send).toBeEnabled();

    fireEvent.click(agreement);
    expect(input).toHaveValue('采购协议草稿');
    expect(composer.getByRole('alert')).toBeVisible();
    expect(send).toBeDisabled();
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(composer.getByRole('button', { name: '移除对话对象' }));
    expect(input).toHaveValue('全局草稿');
    expect(composer.queryByRole('alert')).toBeNull();
    expect(api.calls.prompt).toHaveLength(0);

    fireEvent.click(request);
    expect(input).toHaveValue('交付请求草稿');
    expect(send).toBeEnabled();
    fireEvent.click(send);
    await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    expect(api.calls.prompt[0]).toMatchObject({
      text: '交付请求草稿',
      focus: { kind: 'entities' },
    });
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('U1 preserves a staged batch and an edited field draft when a direct review succeeds', async () => {
    const api = readyProject(createReadyChainStoryFixture());
    const prompt = api.agent.prompt;
    const finish = deferred<void>();
    vi.spyOn(api.agent, 'prompt').mockImplementation(async (input) => {
      const result = await prompt(input);
      if (api.calls.prompt.length === 1) await finish.promise;
      return result;
    });
    render(<EditorScreen rootPath="/models/procurement" />);
    const script = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    fireEvent.click(
      await script.findByRole('button', { name: '添加修改意见' }),
    );
    fireEvent.change(script.getByPlaceholderText('说明这一步应该怎么改'), {
      target: { value: '保留另一个批次' },
    });
    fireEvent.click(script.getByRole('button', { name: '保存修改意见' }));
    await selectStoryTool('修改意见');
    fireEvent.click(
      await screen.findByRole('button', { name: '生成 AI 修订草稿' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '修改意见' })).toBeNull(),
    );
    const composer = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: '业务场景',
    });
    expect(composer.value).toContain('保留另一个批次');

    await selectStoryTool('字段审阅');
    const fields = within(
      await screen.findByRole('dialog', { name: '字段审阅' }),
    );
    const [field] = fields.getAllByRole('button', { name: /^审阅字段 / });
    assert(field);
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '直接让 AI 修改此字段' }),
    );
    const directDraft =
      await script.findByPlaceholderText('说明这一步应该怎么改');
    const original = '核对直接修订的日期';
    fireEvent.change(directDraft, { target: { value: original } });
    expect(api.calls.prompt).toHaveLength(0);
    const directSend = script.getByRole('button', { name: '交给 AI 修改' });
    act(() => {
      fireEvent.click(directSend);
      fireEvent.click(directSend);
    });
    await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    fireEvent.change(directDraft, { target: { value: '发送期间编辑' } });
    fireEvent.change(directDraft, { target: { value: original } });
    await act(async () => finish.resolve());
    expect(directDraft).toHaveValue(original);
    expect(directDraft).toBeVisible();
    expect(composer.value).toContain('保留另一个批次');
    expect(api.calls.prompt[0]?.focus).toMatchObject({
      kind: 'canvas',
      storyReviewFocus: {
        comments: [expect.objectContaining({ comment: original })],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: '发送建模请求' }));
    await waitFor(() => expect(api.calls.prompt).toHaveLength(2));
    expect(api.calls.prompt[1]?.focus).toMatchObject({
      kind: 'canvas',
      storyReviewFocus: {
        comments: [expect.objectContaining({ comment: '保留另一个批次' })],
      },
    });
  });

  it.each([true, false])(
    'U1 submits a direct field review once and offers no transcript replay (success: %s)',
    async (success) => {
      const api = readyProject(createReadyChainStoryFixture());
      const originalPrompt = api.agent.prompt;
      vi.spyOn(api.agent, 'prompt').mockImplementation(async (input) => {
        await originalPrompt(input);
        const review =
          input.focus?.kind === 'canvas' && input.focus.storyReviewFocus;
        if (review && !success)
          return { success: false, error: '字段修订中断' };
        api.agentMock.emitEvent(
          {
            type: 'assistant-message',
            parts: [
              { type: 'text', text: review ? '字段修订回复' : '普通建模回复' },
            ],
            done: true,
          },
          input,
        );
        return { success: true };
      });
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      await screen.findByRole('region', { name: '业务故事' });
      await selectStoryTool('字段审阅');
      const fields = within(
        await screen.findByRole('dialog', { name: '字段审阅' }),
      );
      const [field] = fields.getAllByRole('button', { name: /^审阅字段 / });
      assert(field);
      fireEvent.keyDown(field, { key: 'ArrowDown' });
      fireEvent.click(
        await screen.findByRole('menuitem', { name: '直接让 AI 修改此字段' }),
      );
      fireEvent.change(
        await screen.findByPlaceholderText('说明这一步应该怎么改'),
        {
          target: { value: '按确认后的签约日期修改' },
        },
      );
      fireEvent.click(screen.getByRole('button', { name: '交给 AI 修改' }));
      await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
      expect(api.calls.prompt[0]).toMatchObject({
        focus: {
          kind: 'canvas',
          storyReviewFocus: {
            comments: [
              expect.objectContaining({ comment: '按确认后的签约日期修改' }),
            ],
          },
        },
      });
      const composer = within(screen.getByRole('region', { name: 'AI 指令' }));
      const reviewReply = (
        await composer.findByText(success ? '字段修订回复' : '字段修订中断')
      ).closest<HTMLElement>('[data-role="assistant"]');
      assert(reviewReply);
      for (const name of ['重新生成', '继续', '重试', '编辑问题'])
        expect(within(reviewReply).queryByRole('button', { name })).toBeNull();
      expect(api.calls.prompt).toHaveLength(1);
      expect(api.calls.persistence).toHaveLength(0);

      const input = composer.getByRole('textbox', { name: '业务场景' });
      fireEvent.change(input, { target: { value: '普通建模问题' } });
      fireEvent.click(composer.getByRole('button', { name: '发送建模请求' }));
      const ordinaryReply = (
        await composer.findByText('普通建模回复')
      ).closest<HTMLElement>('[data-role="assistant"]');
      assert(ordinaryReply);
      fireEvent.click(
        within(ordinaryReply).getByRole('button', { name: '重新生成' }),
      );
      await waitFor(() => expect(api.calls.prompt).toHaveLength(3));
      expect(api.calls.prompt[2]).toMatchObject({
        text: '普通建模问题',
        retryOfTurnId: api.calls.prompt[1]?.turnId,
      });
    },
  );

  it('T1 opens the story tools from one contextual menu and restores focus', async () => {
    const model = createReadyChainStoryFixture();
    const api = readyProject(model);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
      }),
    );
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const trigger = await screen.findByRole('button', { name: '故事工具' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    expect(menu).toHaveTextContent(model.stories[0]!.title);
    expect(menu).toHaveTextContent('第 1 步');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.querySelector('[id$="-label"]')?.textContent),
    ).toEqual([
      '核对本步',
      '审阅记录',
      '修改意见',
      '字段审阅',
      '双例同屏对照',
      '聚合生命周期',
      '假设违约或超时',
      '交付诊断',
      '链式联调',
      '交付中心',
      '概念词典',
      '快速命令',
    ]);
    fireEvent.keyDown(menu, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());

    for (const [tool, title] of [
      ['审阅记录', '本故事审阅清单'],
      ['修改意见', '修改意见'],
      ['交付诊断', '交付中心'],
      ['概念词典', '业务概念词典'],
      ['快速命令', '快速命令'],
    ]) {
      await selectStoryTool(tool);
      const dialog = await screen.findByRole('dialog', { name: title });
      if (tool === '快速命令') fireEvent.keyDown(dialog, { key: 'Escape' });
      else
        fireEvent.click(within(dialog).getByRole('button', { name: '关闭' }));
      await waitFor(() => expect(trigger).toHaveFocus());
    }
    for (const [tool, title] of [
      ['双例同屏对照', '双例同屏对照'],
      ['聚合生命周期', '领域生命周期'],
    ]) {
      await selectStoryTool(tool);
      const stage = within(await screen.findByRole('region', { name: title }));
      fireEvent.click(stage.getByRole('button', { name: /返回全景履约故事/ }));
      await waitFor(() => expect(trigger).toHaveFocus());
    }

    fireEvent.keyDown(trigger, { key: 'Enter' });
    const chainItem = await screen.findByRole('menuitem', { name: '链式联调' });
    await waitFor(() =>
      expect(chainItem).toHaveAttribute('aria-disabled', 'false'),
    );
    fireEvent.click(chainItem);
    const drawer = within(
      await screen.findByRole('dialog', { name: '链式联调' }),
    );
    expect(
      drawer.getByRole('tab', { name: '正向联调', selected: true }),
    ).toBeVisible();
    expect(invoke).not.toHaveBeenCalled();
    fireEvent.click(drawer.getByRole('button', { name: '关闭' }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(api.calls.prompt).toHaveLength(0);
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('pauses rehearsal when quick commands hand off to story tools and cancels back to the story', async () => {
    readyProject(createDesktopStoryFixture());
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const play = await screen.findByRole('button', { name: '开始演练' });
    await waitFor(() => expect(play).toBeEnabled());
    fireEvent.click(play);
    expect(screen.getByRole('button', { name: '暂停演练' })).toBeEnabled();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    const input = await screen.findByLabelText('搜索命令或业务对象');
    fireEvent.change(input, { target: { value: '故事工具' } });
    await screen.findByRole('option', { name: '故事工具' });
    fireEvent.keyDown(input, { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    await waitFor(() =>
      expect(menu).toContainElement(document.activeElement as HTMLElement),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '故事工具' })).toHaveFocus(),
    );
    expect(menu).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始演练' })).toBeEnabled();
  });

  it.each([
    ['双例同屏对照', '对比故事变化点', '双例同屏对照'],
    ['聚合生命周期', '查看当前领域生命周期', '领域生命周期'],
  ])(
    'finds %s and disables story commands while viewing it',
    async (query, command, region) => {
      readyProject(createDesktopStoryFixture());
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      await screen.findByRole('button', { name: '故事工具' });
      const trigger = screen.getByRole('button', { name: '打开快速命令' });
      trigger.focus();
      fireEvent.click(trigger);
      const input = await screen.findByLabelText('搜索命令或业务对象');
      fireEvent.change(input, { target: { value: query } });
      fireEvent.click(await screen.findByRole('option', { name: command }));
      const view = await screen.findByRole('region', { name: region });
      await waitFor(() =>
        expect(view).toContainElement(document.activeElement as HTMLElement),
      );

      trigger.focus();
      fireEvent.click(trigger);
      const palette = await screen.findByRole('dialog', { name: '快速命令' });
      for (const name of ['故事工具', '修改意见', '假设违约或超时', command]) {
        expect(within(palette).getByRole('option', { name })).toHaveAttribute(
          'aria-disabled',
          'true',
        );
      }
      const search = within(palette).getByLabelText('搜索命令或业务对象');
      fireEvent.change(search, { target: { value: '故事工具' } });
      fireEvent.keyDown(search, { key: 'Enter' });
      expect(palette).toBeVisible();
      expect(screen.queryByRole('menu')).toBeNull();
      fireEvent.keyDown(search, { key: 'Escape' });
      fireEvent.keyDown(search, { key: 'Escape' });
      await waitFor(() => expect(trigger).toHaveFocus());
      fireEvent.click(
        within(view).getByRole('button', { name: /返回全景履约故事/ }),
      );
      await waitFor(() => expect(trigger).toHaveFocus());
    },
  );

  it('T2 locates the request from the receipt through quick commands and stages a contextual draft without sending', async () => {
    const model = createDesktopStoryFixture();
    const api = readyProject(model);
    const simulate = vi.spyOn(api.story, 'simulate');
    render(<EditorScreen rootPath="/models/procurement" />);
    const stage = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    fireEvent.click(
      await stage.findByRole('button', { name: /^采购方确认《交付确认》$/ }),
    );
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    const commandInput = await screen.findByLabelText('搜索命令或业务对象');
    fireEvent.change(commandInput, { target: { value: '假设违约或超时' } });
    fireEvent.keyDown(commandInput, { key: 'Enter' });
    const trial = await stage.findByRole('region', { name: '如果违约或超时' });
    await waitFor(() =>
      expect(
        stage.getByRole('button', { name: '如果违约或超时' }),
      ).toHaveFocus(),
    );
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    expect(simulate).not.toHaveBeenCalled();
    expect(stage.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    fireEvent.click(
      await within(trial).findByRole('button', {
        name: /到期仍未|未收到履约确认/,
      }),
    );
    await within(trial).findByRole('button', { name: '恢复正常流' });
    await waitFor(() =>
      expect(within(trial).queryByText('正在推演…')).toBeNull(),
    );
    const story = model.stories[0]!;
    expect(simulate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        flowId: story.id,
        stepRef: `${story.id}#${story.steps[1]!.id}`,
      }),
    );
    fireEvent.click(
      within(trial).getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
    const input = screen.getByRole('textbox', { name: '业务场景' });
    expect((input as HTMLTextAreaElement).value).toContain('交付请求');
    expect(api.calls.prompt).toHaveLength(0);
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('T3 prepares an unsent second example when no comparison exists', async () => {
    const model = createDesktopStoryFixture();
    const api = readyProject(model);
    render(<EditorScreen rootPath="/models/procurement" />);
    await selectStoryTool('双例同屏对照');
    const comparison = within(
      await screen.findByRole('region', { name: '双例同屏对照' }),
    );
    expect(comparison.getByText('暂无可对照的第二例')).toBeVisible();
    fireEvent.click(comparison.getByRole('button', { name: '补写第二例' }));
    expect(screen.queryByRole('region', { name: '双例同屏对照' })).toBeNull();
    expect(
      (screen.getByRole('textbox', { name: '业务场景' }) as HTMLTextAreaElement)
        .value,
    ).toContain(model.stories[0]!.title);
    expect(api.calls.prompt).toHaveLength(0);
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('T3 compares the real direct order and quote-based order quantities and unit prices', async () => {
    const { document } = await loadStoryLensScenario('normal');
    const api = readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await screen.findByRole('heading', { name: '直接签约' });
    await selectStoryTool('双例同屏对照');
    const comparison = within(
      await screen.findByRole('region', { name: '双例同屏对照' }),
    );
    fireEvent.click(
      await comparison.findByRole('button', { name: /只看差异/ }),
    );
    const signing = comparison.getByRole('button', {
      name: /商品订单合同.*角色变化/,
    });
    expect(signing).toHaveAttribute('aria-expanded', 'true');
    const signingRow = signing.closest('article');
    assert(signingRow);
    const quantities = within(
      within(signingRow).getByRole('group', { name: '订购数量' }),
    );
    expect(
      quantities.getByRole('button', {
        name: '直接签约 · 订购数量 · 查看字段',
      }),
    ).toHaveTextContent('3');
    expect(
      quantities.getByRole('button', {
        name: '经询价报价签约 · 订购数量 · 查看字段',
      }),
    ).toHaveTextContent('12');
    const prices = within(
      within(signingRow).getByRole('group', { name: '每件单价' }),
    );
    expect(
      prices.getByRole('button', {
        name: '直接签约 · 每件单价 · 查看字段',
      }),
    ).toHaveTextContent('15.00');
    const price = prices.getByRole('button', {
      name: '经询价报价签约 · 每件单价 · 查看字段',
    });
    expect(price).toHaveTextContent('12.50');
    fireEvent.click(price);
    expect(
      await screen.findByRole('heading', { name: '经询价报价签约' }),
    ).toBeVisible();
    fireEvent.click(
      await screen.findByRole('button', { name: '返回双例同屏对照' }),
    );
    const returned = within(
      await screen.findByRole('region', { name: '双例同屏对照' }),
    );
    expect(
      await returned.findByRole('button', {
        name: '经询价报价签约 · 每件单价 · 查看字段',
      }),
    ).toHaveFocus();
    expect(returned.getByRole('button', { name: /只看差异/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(returned.getByRole('button', { name: '复用履约' }));
    const input = screen.getByRole('textbox', { name: '业务场景' });
    expect((input as HTMLTextAreaElement).value).toContain(
      '对照例：经询价报价签约',
    );
    expect(api.calls.prompt).toHaveLength(0);
    expect(api.calls.persistence).toHaveLength(0);
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(api.calls.prompt[0]?.focus).toMatchObject({
        kind: 'canvas',
        reviewRequest: {
          kind: 'variation',
          storyId: 'direct-order',
          comparisonFlowId: 'order-from-quotation',
          variationKind: 'roleify_and_invert_dependency',
        },
      }),
    );
  });

  it('restores the right comparison field and shows unavailable if the runtime disconnects', async () => {
    const { document } = await loadStoryLensScenario('normal');
    const api = readyProject(document);
    const startSession = vi.spyOn(api.chainDebug, 'startSession');
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    const compare = vi.spyOn(api.story, 'compare');
    render(<EditorScreen rootPath="/models/procurement" />);
    await selectStoryTool('双例同屏对照');
    const view = await screen.findByRole('region', { name: '双例同屏对照' });
    const label = '经询价报价签约 · 查词典 · 每件单价';
    const source = await within(view).findByRole('button', { name: label });
    source.focus();
    fireEvent.click(source);
    const glossary = within(await findGlossary());
    expect(glossary.getByRole('heading', { name: '每件单价' })).toBeVisible();
    const currentSource = glossary
      .getByText('当前来源', { exact: true })
      .closest('li');
    expect(currentSource).toHaveTextContent('经询价报价签约');
    closeWorkbenchDialog('业务概念词典');
    const returned = within(
      await screen.findByRole('region', { name: '双例同屏对照' }),
    );
    await waitFor(() =>
      expect(returned.getByRole('button', { name: label })).toHaveFocus(),
    );
    expect(
      returned.getByRole('button', {
        name: '经询价报价签约 · 每件单价 · 查看字段',
      }),
    ).toHaveTextContent('12.50');
    expect(
      returned.getByRole('button', { name: '直接签约 · 每件单价 · 查看字段' }),
    ).toHaveTextContent('15.00');
    expect(
      returned.getByRole('radio', { name: '全部 7', checked: true }),
    ).toBeVisible();
    expect(compare).toHaveBeenCalledOnce();

    act(() => api.disconnectRuntime());
    const unavailable = within(
      screen.getByRole('region', { name: '双例同屏对照' }),
    );
    expect(unavailable.getByRole('alert')).toHaveTextContent(
      '当前工作区不可用，无法读取双例比较。',
    );
    expect(unavailable.queryByText('此范围没有对应步骤')).toBeNull();
    expect(unavailable.queryByRole('radio', { name: '全部 0' })).toBeNull();
    expect(unavailable.queryByRole('article')).toBeNull();
    expect(unavailable.queryByRole('button', { name: '重试' })).toBeNull();
    expect(
      unavailable.getByRole('button', { name: '复用履约' }),
    ).toBeDisabled();
    expect(compare).toHaveBeenCalledOnce();
    expect(startSession).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('looks up the authored field in business and engineering views without changing the story step', async () => {
    const { document } = await loadStoryLensScenario('normal');
    const api = readyProject(document);
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    const review = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    const step = () =>
      review
        .getByLabelText('故事阅读区')
        .querySelector('[aria-current="step"]');
    await waitFor(() => expect(step()).toHaveAttribute('data-story-step', '1'));
    await selectStoryTool('字段审阅');
    const audit = within(
      await screen.findByRole('dialog', { name: '字段审阅' }),
    );
    const label = '审阅字段 订单总价';
    const field = await audit.findByRole('button', { name: label });
    field.focus();
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '查词典' }));
    const glossary = within(await findGlossary());
    const termHeading = glossary.getByRole('heading', {
      name: '订单总价',
    });
    await waitFor(() => expect(termHeading).toHaveFocus());
    closeWorkbenchDialog('业务概念词典');
    const returned = within(
      await screen.findByRole('dialog', { name: '字段审阅' }),
    );
    await waitFor(() =>
      expect(returned.getByRole('button', { name: label })).toHaveFocus(),
    );
    fireEvent.keyDown(returned.getByRole('button', { name: label }), {
      key: 'Escape',
    });
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    const xray = within(
      await review.findByRole('region', { name: '工程契约 X 光' }),
    );
    const lookup = await xray.findByRole('button', {
      name: '查词典 · 订单总价',
    });
    lookup.focus();
    fireEvent.click(lookup);
    expect(
      within(await findGlossary()).getByRole('heading', {
        name: '订单总价',
      }),
    ).toBeVisible();
    closeWorkbenchDialog('业务概念词典');
    await waitFor(() => expect(lookup).toHaveFocus());
    expect(screen.getByRole('radio', { name: '工程视角' })).toBeChecked();
    expect(step()).toHaveAttribute('data-story-step', '1');
    expect(invoke).not.toHaveBeenCalled();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it.each(['none', 'source', 'author', 'duplicate'] as const)(
    'resolves the engineering case only for the exact repeated occurrence (%s)',
    async (alteration) => {
      const { document, analysis } = repeatedStoryDelivery(alteration);
      const api = readyProject(document);
      vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
        async ({ revision }) => ({
          success: true,
          analysis: { ...analysis, revision },
        }),
      );
      const invoke = vi.spyOn(api.chainDebug, 'invoke');
      render(<EditorScreen rootPath="/models/procurement" />);
      const story = within(
        await screen.findByRole('region', { name: '业务故事' }),
      );
      fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
      for (const [activity, stepRef] of [
        ['首次发起', 'late#1'],
        ['再次发起', 'late#3'],
      ] as const) {
        const summary = await story.findByRole('button', {
          name: new RegExp(`${activity}《交付请求》$`),
        });
        const step = within(
          summary.closest(`[data-story-step-key="${stepRef}"]`)! as HTMLElement,
        );
        if (summary.getAttribute('aria-expanded') !== 'true')
          fireEvent.click(summary);
        const xray = within(
          await step.findByRole('region', { name: '工程契约 X 光' }),
        );
        const request = xray.getByRole('button', { name: '请求与响应' });
        if (alteration === 'duplicate' && stepRef === 'late#3') {
          expect(request).toBeDisabled();
        } else {
          await waitFor(() => expect(request).toBeEnabled());
        }
        fireEvent.mouseDown(xray.getByRole('tab', { name: '权限与履约' }), {
          button: 0,
        });
        const negative = { name: '禁止其他角色发起 · HTTP 403' };
        if (alteration === 'none' && stepRef === 'late#3') {
          expect(await xray.findByRole('button', negative)).toBeVisible();
        } else {
          expect(xray.queryByRole('button', negative)).toBeNull();
        }
      }
      expect(invoke).not.toHaveBeenCalled();
      expect(api.calls.persistence).toHaveLength(0);
    },
  );

  it('returns through a nested glossary and contract to the exact procurement call, focus, filter and draft', async () => {
    const { document } = await loadStoryLensScenario('normal');
    const api = readyProject(document);
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf({
          ...api.agentMock.liveModel()!,
          ...input,
        }),
      }),
    );
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const start = vi.spyOn(api.chainDebug, 'startSession');
    const draft = '先问清两次签约的已付金额';
    fireEvent.change(await screen.findByRole('textbox', { name: '业务场景' }), {
      target: { value: draft },
    });
    const currentStep = () =>
      screen
        .getByLabelText('故事阅读区')
        .querySelector('[aria-current="step"]');
    await waitFor(() =>
      expect(currentStep()).toHaveAttribute(
        'data-story-step-key',
        'direct-order#sign',
      ),
    );
    const play = screen.getByRole('button', { name: '开始演练' });
    await waitFor(() => expect(play).toBeEnabled());
    fireEvent.click(play);
    expect(screen.getByRole('button', { name: '暂停演练' })).toBeEnabled();
    fireEvent.keyDown(window, { key: 'e', metaKey: true });
    const delivery = within(
      await screen.findByRole('dialog', { name: '交付中心' }),
    );
    selectWorkbenchTab('OpenAPI 3.1 契约');
    fireEvent.click(await delivery.findByRole('radio', { name: '按接口' }));
    const search = delivery.getByRole('searchbox', { name: '搜索契约' });
    fireEvent.change(search, { target: { value: '支付' } });
    fireEvent.click(
      await delivery.findByRole('button', {
        name: 'POST /commodity-orders/{contractId}/payment/confirmation',
      }),
    );
    fireEvent.click(
      await delivery.findByRole('button', {
        name: /^直接签约 .*direct-order#pay$/,
      }),
    );
    expect(delivery.getByLabelText('HAL 响应体')).toHaveTextContent('4500');
    const example = /^经询价报价签约 .*order-from-quotation#pay$/;
    fireEvent.click(await delivery.findByRole('button', { name: example }));
    expect(delivery.getByLabelText('HAL 响应体')).toHaveTextContent('15000');
    const lookup = await delivery.findByRole('button', {
      name: '词典：paid_minor',
    });
    lookup.focus();
    fireEvent.click(lookup);
    expect(
      within(await findGlossary()).getByRole('heading', {
        name: '已付货款',
      }),
    ).toBeVisible();
    const name = /^查看契约 · 经询价报价签约/;
    const nested = await within(await findGlossary()).findByRole('button', {
      name,
    });
    nested.focus();
    fireEvent.click(nested);
    const inner = await screen.findByRole('dialog', { name: '交付中心' });
    expect(await within(inner).findByLabelText('HAL 响应体')).toHaveTextContent(
      '15000',
    );
    fireEvent.keyDown(inner, { key: 'e', metaKey: true });
    const back = within(await findGlossary());
    await waitFor(() =>
      expect(back.getByRole('button', { name })).toHaveFocus(),
    );
    closeWorkbenchDialog('业务概念词典');
    const returned = within(
      await screen.findByRole('dialog', { name: '交付中心' }),
    );
    expect(
      returned.getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true }),
    ).toBeVisible();
    expect(returned.getByRole('searchbox', { name: '搜索契约' })).toHaveValue(
      '支付',
    );
    expect(await returned.findByLabelText('HAL 响应体')).toHaveTextContent(
      '15000',
    );
    await waitFor(() =>
      expect(
        returned.getByRole('button', { name: '词典：paid_minor' }),
      ).toHaveFocus(),
    );
    closeWorkbenchDialog('交付中心');
    expect(
      await screen.findByRole('button', { name: '开始演练' }),
    ).toBeEnabled();
    expect(currentStep()).toHaveAttribute(
      'data-story-step-key',
      'direct-order#sign',
    );
    expect(screen.getByRole('textbox', { name: '业务场景' })).toHaveValue(
      draft,
    );
    expect(api.calls.prompt).toEqual([]);
    expect(start).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('opens the exact procurement verification fields from support, search, and quick commands', async () => {
    const { document } = await loadStoryLensScenario('normal');
    const api = readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await screen.findByRole('heading', { name: '直接签约' });
    const rail = within(screen.getByRole('complementary', { name: '业务流' }));
    const supporting = within(rail.getByRole('region', { name: '支撑域' }));
    const expectField = async (name: string, sequence: string) => {
      const review = await screen.findByRole('region', { name: '业务故事' });
      expect(
        within(review).getByRole('heading', { name: '直接签约' }),
      ).toBeVisible();
      const field = () =>
        review.querySelector(
          '[data-story-field="' + name + '"][aria-current="true"]',
        );
      await waitFor(() => expect(field()).toHaveFocus());
      expect(field()?.closest('[data-story-step]')).toHaveAttribute(
        'data-story-step',
        sequence,
      );
    };

    const payment = supporting.getByRole('button', { name: '快捷支付渠道' });
    expect(payment).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(payment);
    const proof = supporting.getByRole('button', {
      name: '支付凭证',
    });
    proof.focus();
    fireEvent.click(proof);
    const paymentDialog = await screen.findByRole('dialog', {
      name: '快捷支付渠道 · 支付凭证',
    });
    fireEvent.click(
      within(paymentDialog).getByRole('button', { name: '关闭' }),
    );
    await waitFor(() => expect(proof).toHaveFocus());
    fireEvent.click(proof);
    const paymentSources = within(
      await screen.findByRole('dialog', { name: '快捷支付渠道 · 支付凭证' }),
    );
    expect(paymentSources.getByText(/模型只关联了凭证/)).toBeVisible();
    expect(
      paymentSources.getByRole('button', {
        name: /经询价报价签约.*渠道支付凭证编号.*候选字段/,
      }),
    ).toBeVisible();
    fireEvent.click(
      paymentSources.getByRole('button', {
        name: /直接签约.*第 3 步.*渠道支付凭证编号.*候选字段/,
      }),
    );
    await expectField('payment_proof_id', '3');

    const search = rail.getByRole('searchbox');
    fireEvent.change(search, { target: { value: '仓储履约服务' } });
    const warehouse = within(
      await rail.findByRole('region', { name: '支撑域 · 仓储履约服务' }),
    );
    fireEvent.click(
      warehouse.getByRole('button', {
        name: /直接签约.*第 5 步.*仓储发货单编号.*候选字段/,
      }),
    );
    await expectField('dispatch_note_id', '5');

    fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
    const command = await screen.findByLabelText('搜索命令或业务对象');
    fireEvent.change(command, { target: { value: '电子发票' } });
    fireEvent.click(
      await screen.findByRole('option', {
        name: /直接签约.*第 7 步.*电子发票号码.*税务开票服务/,
      }),
    );
    await expectField('invoice_number', '7');
    expect(api.calls.persistence).toHaveLength(0);
    expect(api.calls.prompt).toHaveLength(0);
  });

  it('keeps a credential with no observed fields searchable as a read-only preview', async () => {
    const { document } = await loadStoryLensScenario('normal');
    for (const story of document.stories) {
      for (const step of story.steps) delete step.values.payment_proof_id;
    }
    const api = readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await screen.findByRole('heading', { name: '直接签约' });
    const rail = within(screen.getByRole('complementary', { name: '业务流' }));
    fireEvent.change(rail.getByRole('searchbox'), {
      target: { value: '支付凭证' },
    });
    fireEvent.click(
      await rail.findByRole('button', {
        name: /快捷支付渠道 · 支付凭证.*只读/,
      }),
    );
    const preview = within(
      await screen.findByRole('dialog', { name: '快捷支付渠道 · 支付凭证' }),
    );
    expect(preview.getByText('暂无可定位的故事字段。')).toBeVisible();
    expect(preview.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(preview.getByRole('button', { name: '关闭' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: '直接签约' }),
    ).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('N4 prioritizes assumptions and opens the remaining dispute in its own flow', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    const alternate = {
      ...structuredClone(primary),
      id: 'second-procurement',
      title: '另一条采购履约流',
    };
    model.stories.push(alternate);
    model.assumptions = [
      {
        type: 'assumption',
        id: 'assumption.signing',
        category: 'pre_contract_boundary',
        status: 'ai_assumed',
        impact: 'high',
        summary: '签署即生效',
        currentChoice: '双方签署时生效',
        rationale: '材料未明示生效条件。',
        alternatives: [
          {
            id: 'deposit',
            label: '付定金后生效',
            businessEffect: '签署与生效分开。',
          },
        ],
        targetRefs: [{ storyId: primary.id, stepId: primary.steps[0]!.id }],
      },
    ];
    model.disputes = [
      {
        type: 'dispute_playback',
        id: 'dispute.second-procurement',
        title: '核对另一条采购流的签署时点',
        challengerRole: '财务',
        claim: '采购协议的签署时点待复核。',
        evidenceChain: [
          {
            stepRef: { storyId: alternate.id, stepId: alternate.steps[0]!.id },
            evidenceLabel: '采购协议',
            proofField: 'asOf',
            explanation: '核对签署时点。',
          },
        ],
        verdict: '以原始采购协议为准。',
        status: 'gap_reported',
      },
    ];
    readyProject(model);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const top = within(screen.getByRole('banner', { name: '工作台顶栏' }));
    const rail = within(screen.getByRole('complementary', { name: '业务流' }));
    const inbox = within(rail.getByRole('region', { name: '待确认收件箱' }));
    const review = within(screen.getByRole('region', { name: '业务故事' }));
    await review.findByText(/本故事待确认 1 项/);
    const commandTrigger = top.getByRole('button', { name: '打开快速命令' });
    commandTrigger.focus();
    fireEvent.click(commandTrigger);
    const palette = within(
      await screen.findByRole('dialog', { name: '快速命令' }),
    );
    expect(
      palette.getByRole('option', { name: /处理下一项待确认/ }),
    ).not.toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(
      palette.getByRole('option', { name: '待确认收件箱 · 口径与争议' }),
    );
    const allReviews = await screen.findByRole('dialog', {
      name: '审阅收件箱',
    });
    expect(allReviews).toHaveTextContent('签署即生效');
    expect(allReviews).toHaveTextContent(model.disputes[0]!.title);
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    await waitFor(() =>
      expect(allReviews).toContainElement(
        document.activeElement as HTMLElement,
      ),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(commandTrigger).toHaveFocus());

    fireEvent.click(top.getByRole('button', { name: '待确认 1' }));
    const assumption = (
      await review.findByRole('heading', { name: '签署即生效' })
    ).closest('article');
    await waitFor(() => expect(assumption).toHaveFocus());
    expect(review.queryByRole('navigation', { name: '争议待核对' })).toBeNull();
    fireEvent.click(review.getByRole('button', { name: '沿用当前口径' }));
    await review.findByText(/已审阅 1\/1/);
    expect(top.queryByRole('button', { name: /^待确认/ })).toBeNull();
    expect(inbox.queryByRole('button', { name: /签署即生效/ })).toBeNull();

    fireEvent.click(top.getByRole('radio', { name: '工程视角' }));
    fireEvent.click(inbox.getByRole('button', { name: /核对另一条采购流/ }));
    expect(
      top.getByRole('radio', { name: '业务视角', checked: true }),
    ).toBeVisible();
    expect(
      await review.findByRole('heading', { name: alternate.title }),
    ).toBeVisible();
    const card = await review.findByRole('article', {
      name: model.disputes[0]!.title,
    });
    const step = card.closest('[data-story-step]')!;
    const toggle = within(step as HTMLElement).getByRole('button', {
      expanded: true,
    });
    await waitFor(() => expect(card).toHaveFocus());
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(inbox.getByRole('button', { name: /核对另一条采购流/ }));
    const reopened = await review.findByRole('article', {
      name: model.disputes[0]!.title,
    });
    await waitFor(() => expect(reopened).toHaveFocus());
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(within(reopened).getByRole('button', { name: '确认举证' }));
    await waitFor(() => {
      expect(
        rail.getByRole('region', { name: '待确认收件箱' }),
      ).toHaveTextContent('暂无待确认项');
      expect(review.getByText(/已审阅 1\/1/)).toBeVisible();
      expect(
        review.queryByRole('navigation', { name: '争议待核对' }),
      ).toBeNull();
    });
    await selectStoryTool('审阅记录');
    const records = within(
      await screen.findByRole('dialog', { name: '本故事审阅清单' }),
    );
    fireEvent.click(records.getByRole('button', { name: '定位' }));
    await waitFor(() => expect(reopened).toHaveFocus());
    expect(reopened).toHaveAttribute('data-pending', 'false');
  });

  it('N1 keeps inbox scroll and focuses only the last requested item after a late projection', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    const alternate = {
      ...structuredClone(primary),
      id: 'zz-review',
      title: '另一条待确认流程',
    };
    model.stories.push(alternate);
    model.assumptions = [
      { owner: primary, title: '付款口径' },
      { owner: primary, title: '同一步另一项口径' },
      { owner: alternate, title: '交付口径' },
    ].map(({ owner, title }, index) => ({
      type: 'assumption',
      id: 'assumption.review-' + index,
      category: 'pre_contract_boundary',
      status: 'ai_assumed',
      impact: 'high',
      summary: title,
      currentChoice: '当前约定',
      rationale: '待确认的合同条件。',
      alternatives: [],
      targetRefs: [{ storyId: owner.id, stepId: owner.steps[0]!.id }],
    }));
    const api = readyProject(model);
    let release: (() => void) | undefined;
    let waitForAlternate = false;
    const read = api.story.read;
    api.story.read = async (input) => {
      if (waitForAlternate && input.flowId === alternate.id) {
        const pending = deferred<void>();
        release = pending.resolve;
        await pending.promise;
      }
      return read(input);
    };
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const rail = screen.getByRole('complementary', { name: '业务流' });
    const inboxElement = within(rail).getByRole('region', {
      name: '待确认收件箱',
    });
    const inbox = within(inboxElement);
    fireEvent.click(inbox.getByRole('button', { name: /付款口径/ }));
    const review = within(screen.getByRole('region', { name: '业务故事' }));
    const payment = () =>
      review.getByRole('heading', { name: '付款口径' }).closest('article');
    await waitFor(() => expect(payment()).toHaveFocus());
    const scroller = inboxElement.parentElement!;
    scroller.scrollTop = 120;
    waitForAlternate = true;
    fireEvent.click(inbox.getByRole('button', { name: /交付口径/ }));
    await waitFor(() => expect(release).toBeTypeOf('function'));
    fireEvent.click(inbox.getByRole('button', { name: /同一步另一项口径/ }));
    await waitFor(() =>
      expect(
        review
          .getByRole('heading', { name: '同一步另一项口径' })
          .closest('article'),
      ).toHaveFocus(),
    );
    fireEvent.click(inbox.getByRole('button', { name: /付款口径/ }));
    await waitFor(() => expect(payment()).toHaveFocus());
    await act(async () => release?.());
    expect(payment()).toHaveFocus();
    expect(scroller.scrollTop).toBe(120);
    expect(inbox.getByRole('button', { name: /付款口径/ })).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(
      inbox.getByRole('button', { name: /同一步另一项口径/ }),
    ).not.toHaveAttribute('aria-current');
    expect(review.queryByRole('heading', { name: '交付口径' })).toBeNull();
  });

  it('shares field search with quick commands and restores a favorite’s remembered step', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    const alternate = {
      ...structuredClone(primary),
      id: 'zz-alternate',
      title: '另一个采购故事',
    };
    alternate.steps[1]!.values = {};
    model.stories.push(alternate);
    readyProject(model);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const rail = within(screen.getByRole('complementary', { name: '业务流' }));
    const review = within(screen.getByRole('region', { name: '业务故事' }));
    if (!review.queryByRole('heading', { name: primary.title }))
      fireEvent.click(
        rail.getByRole('treeitem', { name: new RegExp(primary.title) }),
      );
    await review.findByRole('heading', { name: primary.title });
    fireEvent.click(review.getByRole('button', { name: '收藏流程' }));
    const search = rail.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'expired_at' } });
    fireEvent.keyDown(search, { key: 'Enter' });
    const field = () =>
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[data-story-field="expired_at"][aria-current="true"]');
    await waitFor(() => expect(field()).toHaveFocus());
    expect(field()?.closest('[data-story-step]')).toHaveAttribute(
      'data-story-step',
      '2',
    );

    fireEvent.keyDown(search, { key: 'Escape' });
    fireEvent.click(rail.getByRole('treeitem', { name: /另一个采购故事/ }));
    await review.findByRole('heading', { name: alternate.title });
    fireEvent.click(
      within(rail.getByRole('region', { name: '收藏' })).getByRole('button', {
        name: primary.title,
      }),
    );
    await waitFor(() =>
      expect(
        review
          .getByLabelText('故事阅读区')
          .querySelector('[data-story-step][aria-current="step"]'),
      ).toHaveAttribute('data-story-step', '2'),
    );
    expect(field()).toBeNull();
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.change(await screen.findByLabelText('搜索命令或业务对象'), {
      target: { value: 'expired_at' },
    });
    const results = within(screen.getByRole('group', { name: '流程与步骤' }));
    fireEvent.click(results.getByRole('option', { name: /expired_at/ }));
    await waitFor(() => expect(field()).toHaveFocus());
    fireEvent.click(review.getByRole('button', { name: '取消收藏流程' }));
    expect(rail.queryByRole('region', { name: '收藏' })).toBeNull();
    expect(field()).toBeInTheDocument();
  });

  it('opens one glossary above the same canvas and remains available with the graph closed', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector('[data-region="canvas-viewport"]');
    const graph = within(
      screen.getByRole('complementary', { name: '伴随四色图' }),
    );
    const trigger = graph.getByRole('button', {
      name: '概念词典',
    });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await findGlossary();
    const glossary = within(dialog);
    expect(glossary.getByRole('searchbox', { name: '搜索词典' })).toBeVisible();
    expect(glossary.queryByRole('table', { name: '业务对象列表' })).toBeNull();
    expect(glossary.queryByRole('button', { name: '导出 CSV' })).toBeNull();
    expect(container.querySelector('[data-region="canvas-viewport"]')).toBe(
      viewport,
    );
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());
    fireEvent.click(graph.getByRole('button', { name: '关闭伴随图' }));
    expect(
      screen.queryByRole('complementary', { name: '伴随四色图' }),
    ).toBeNull();
    const shiftedGlossary = {
      key: '1',
      code: 'Digit1',
      ctrlKey: true,
      shiftKey: true,
    };
    fireEvent.keyDown(window, shiftedGlossary);
    expect(screen.queryByRole('dialog', { name: '业务概念词典' })).toBeNull();
    fireEvent.keyDown(window, { key: '1', code: 'Digit1', ctrlKey: true });
    const keyboardDialog = await findGlossary();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    fireEvent.keyDown(keyboardDialog, shiftedGlossary);
    expect(keyboardDialog).toBeVisible();
    fireEvent.keyDown(keyboardDialog, {
      key: '1',
      code: 'Digit1',
      ctrlKey: true,
    });
    await waitFor(() => expect(keyboardDialog).not.toBeInTheDocument());
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('keeps lookup and list queries independent and ignores Enter during Chinese composition', async () => {
    const { document } = await loadStoryLensScenario('normal');
    readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = within(await findGlossary());
    const index = within(
      glossary.getByRole('navigation', { name: '概念索引' }),
    );
    expect(index.getByRole('status')).toHaveTextContent('88 个词条');
    const search = glossary.getByRole('searchbox', { name: '搜索词典' });
    fireEvent.change(search, { target: { value: 'expired_at' } });
    const hostMatches = index.getAllByRole('button', { name: /^截止时间/ });
    expect(hostMatches).toHaveLength(5);
    expect(
      index.getByRole('button', { name: /^截止时间.*货款支付申请/ }),
    ).toBeVisible();
    expect(
      index.getByRole('button', { name: /^截止时间.*交付申请/ }),
    ).toBeVisible();
    search.focus();
    fireEvent.compositionStart(search);
    fireEvent.keyDown(search, { key: 'Enter', isComposing: true });
    expect(search).toHaveFocus();
    expect(
      glossary.getByRole('heading', { name: '商品订单合同' }),
    ).toBeVisible();
    fireEvent.compositionEnd(search);
    fireEvent.keyDown(search, { key: 'Enter' });
    const selected = index.getByRole('button', { current: 'page' });
    expect(selected).toHaveTextContent(/^截止时间/);
    expect(selected).toHaveTextContent(/申请|报价|询价/);
    const list = await openGlossaryList();
    expect(list.getByRole('table', { name: '业务对象列表' })).toHaveAttribute(
      'aria-rowcount',
      '24',
    );
    fireEvent.change(list.getByRole('searchbox', { name: '搜索列表' }), {
      target: { value: '无此对象' },
    });
    expect(list.getByRole('button', { name: '导出 CSV' })).toBeDisabled();
    fireEvent.click(list.getByRole('radio', { name: '词典' }));
    expect(glossary.getByRole('searchbox', { name: '搜索词典' })).toHaveValue(
      'expired_at',
    );
    const restoredIndex = within(
      glossary.getByRole('navigation', { name: '概念索引' }),
    );
    expect(
      restoredIndex.getByRole('button', { current: 'page' }),
    ).toHaveTextContent(selected.textContent!);
    const lookup = glossary.getByRole('searchbox', { name: '搜索词典' });
    fireEvent.change(lookup, { target: { value: '不存在的词条' } });
    expect(restoredIndex.getByRole('status')).toHaveTextContent('0 个词条');
    fireEvent.click(glossary.getByRole('button', { name: '清空筛选' }));
    expect(lookup).toHaveValue('');
    fireEvent.click(glossary.getByRole('radio', { name: '列表' }));
    expect(glossary.getByRole('searchbox', { name: '搜索列表' })).toHaveValue(
      '无此对象',
    );
  });

  it('follows verified order-total dependencies and returns to the same reader', async () => {
    const { document } = await loadStoryLensScenario('normal');
    const api = readyProject(document);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = within(await findGlossary());
    const search = glossary.getByRole('searchbox', { name: '搜索词典' });
    fireEvent.change(search, { target: { value: 'total_amount_minor' } });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(glossary.getByRole('heading', { name: '订单总价' })).toBeVisible();
    const upstream = glossary
      .getByRole('heading', { name: '直接上游' })
      .closest('section')!;
    expect(
      within(upstream).getByRole('button', { name: '商品订单合同 · 订购数量' }),
    ).toBeVisible();
    expect(
      within(upstream).getByRole('button', { name: '商品订单合同 · 每件单价' }),
    ).toBeVisible();
    const downstream = glossary
      .getByRole('heading', { name: '直接下游' })
      .closest('section')!;
    fireEvent.click(
      within(downstream).getByRole('button', {
        name: '货款支付回执 · 已付货款',
      }),
    );
    const paid = glossary.getByRole('heading', {
      name: '已付货款',
    });
    await waitFor(() => expect(paid).toHaveFocus());
    const reverse = glossary
      .getByRole('heading', { name: '直接上游' })
      .closest('section')!;
    expect(
      within(reverse).getByRole('button', { name: '商品订单合同 · 订单总价' }),
    ).toBeVisible();
    fireEvent.click(glossary.getByRole('button', { name: '上一页' }));
    expect(glossary.getByRole('heading', { name: '订单总价' })).toBeVisible();
    expect(search).toHaveValue('total_amount_minor');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('handles canvas zoom keys, including Shift-generated plus, without business RPC', async () => {
    const api = readyProject();
    const read = vi.spyOn(api.story, 'read');
    const preview = vi.spyOn(api.projects, 'deliveryLivePreview');
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    await waitFor(() => {
      expect(read).toHaveBeenCalled();
      expect(preview).toHaveBeenCalled();
    });
    read.mockClear();
    preview.mockClear();
    const requests = [vi.spyOn(api.projects, 'request'), preview, read];
    // React Flow keeps the pan/zoom transform on its viewport element.
    const world = () =>
      container.querySelector('.react-flow__viewport') as HTMLElement;

    for (let x = 0; x < 20; x++)
      fireEvent.pointerMove(world(), { clientX: x, clientY: 50 });
    fireEvent.keyDown(world(), { key: '0', metaKey: true });
    await waitFor(() => expect(world().style.transform).toContain('scale(1)'));

    const reset = world().style.transform;
    fireEvent.keyDown(world(), { code: 'Digit1', shiftKey: true });
    await waitFor(() => expect(world().style.transform).not.toBe(reset));

    const scale = () =>
      Number(/scale\(([^)]+)\)/.exec(world().style.transform)?.[1]);
    fireEvent.keyDown(world(), { key: '0', code: 'Digit0', metaKey: true });
    await waitFor(() => expect(scale()).toBe(1));
    for (const key of [
      { key: '=', code: 'Equal' },
      { key: '+', code: 'Equal', shiftKey: true },
      { key: '+', code: 'NumpadAdd' },
    ]) {
      const before = scale();
      fireEvent.keyDown(world(), key);
      await waitFor(() => expect(scale()).toBeGreaterThan(before));
    }
    for (const request of requests) expect(request).not.toHaveBeenCalled();
  });

  it('removes the outline and split controls and their old shortcuts', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();

    expect(screen.queryByRole('button', { name: '业务结构' })).toBeNull();
    expect(screen.queryByRole('button', { name: /分屏/ })).toBeNull();
    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    fireEvent.keyDown(window, { key: 'f', metaKey: true });
    fireEvent.keyDown(window, { key: 'v' });
    for (const code of ['Digit3', 'Digit4', 'Digit5']) {
      fireEvent.keyDown(window, { code, altKey: true });
    }

    expect(screen.queryByLabelText('搜索业务对象')).toBeNull();
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: '业务概念词典' })).toBeNull();
    expect(screen.queryByLabelText('副视口')).toBeNull();
    expect(
      container.querySelectorAll('[data-region="canvas-viewport"]'),
    ).toHaveLength(1);
  });

  it('opens global diagnostics and toggles flow navigation with Mod+B', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();

    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    expect(screen.queryByRole('complementary', { name: '业务流' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开流程导航' }));
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
  });

  it('exports just the filtered list rows while engineering details are hidden', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = await openGlossaryList();
    const engineering = glossary.getByRole('button', { name: '工程信息' });
    expect(engineering).toHaveAttribute('aria-pressed', 'false');
    const exportButton = glossary.getByRole('button', { name: '导出 CSV' });
    const search = glossary.getByRole('searchbox', { name: '搜索列表' });
    fireEvent.change(search, { target: { value: 'non-existing-entity' } });
    expect(exportButton).toBeDisabled();
    fireEvent.change(search, {
      target: { value: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
    });

    const blobs: Blob[] = [];
    const revokeObjectURL = vi.fn();
    const createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:glossary-test';
    });
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    try {
      fireEvent.click(exportButton);
      expect(click).toHaveBeenCalledOnce();
      const [blob] = blobs;
      if (blob === undefined) throw new Error('Missing CSV Blob');
      const csv = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });
      expect(csv).toContain('"9f790b4d-f91f-59f1-afa0-5408679f49dd"');
      expect(csv).not.toContain('"35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"');
      expect(csv.trim().split('\r\n')).toHaveLength(2);
      await waitFor(
        () =>
          expect(revokeObjectURL).toHaveBeenCalledWith('blob:glossary-test'),
        { timeout: 2_000 },
      );
      createObjectURL.mockImplementationOnce(() => {
        throw new Error('Download unavailable');
      });
      fireEvent.click(exportButton);
      expect(
        glossary.getByText('无法导出业务对象 CSV，请重试。'),
      ).toBeVisible();
      expect(click).toHaveBeenCalledOnce();
      expect(search).toHaveValue('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('G1 switches graph range without leaving the step and locates a reused object by instance', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    model.stories.push({
      ...structuredClone(primary),
      id: 'second-procurement',
      title: '第二条采购故事',
    });
    const api = readyProject(model);
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    const graph = within(
      screen.getByRole('complementary', { name: '伴随四色图' }),
    );
    const readingStep = () =>
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[aria-current="step"]');

    await waitFor(() =>
      expect(readingStep()).toHaveAttribute('data-story-step', '1'),
    );
    const entire = await graph.findByRole('radio', {
      name: '整个故事',
      checked: true,
    });
    fireEvent.click(graph.getByRole('radio', { name: '当前步骤' }));
    const next = await graph.findByRole('button', {
      name: /定位第 2 步：交付请求/,
    });
    fireEvent.click(next);
    await waitFor(() =>
      expect(readingStep()).toHaveAttribute('data-story-step', '2'),
    );
    fireEvent.click(
      await graph.findByRole('button', { name: /定位第 3 步：交付确认/ }),
    );
    await waitFor(() =>
      expect(readingStep()).toHaveAttribute('data-story-step', '3'),
    );
    fireEvent.click(
      await graph.findByRole('button', { name: /定位第 1 步：/ }),
    );
    await waitFor(() =>
      expect(readingStep()).toHaveAttribute('data-story-step', '1'),
    );

    fireEvent.click(entire);
    const request = graph.getByRole('button', { name: /^交付请求（/ });
    fireEvent.keyDown(request, { key: 'Enter' });
    expect(request).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() =>
      expect(readingStep()).toHaveAttribute('data-story-step', '2'),
    );
    expect(request).toHaveAttribute('aria-current', 'step');
    expect(request).toHaveAttribute('data-evidence-path', 'true');

    fireEvent.keyDown(graph.getByRole('button', { name: '定位关联故事' }), {
      key: 'Enter',
    });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: /第二条采购故事 · 第 2 步/ }),
    );
    expect(
      screen.getByRole('heading', { name: '第二条采购故事' }),
    ).toBeVisible();
    await waitFor(() =>
      expect(readingStep()).toHaveAttribute('data-story-step', '2'),
    );
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('G2 keeps the manual camera when switching lenses and reopening the companion', async () => {
    readyProject(createDesktopStoryFixture());
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector(
      '[data-region="canvas-viewport"]',
    )!;
    const world = container.querySelector<HTMLElement>(
      '.react-flow__viewport',
    )!;
    const graph = within(
      screen.getByRole('complementary', { name: '伴随四色图' }),
    );
    fireEvent.click(graph.getByRole('button', { name: /重置为 100%/ }));
    await waitFor(() => expect(world.style.transform).toContain('scale(1)'));
    expect(viewport).toHaveAttribute('data-camera-mode', 'manual');
    const transform = world.style.transform;
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    fireEvent.click(graph.getByRole('button', { name: '关闭伴随图' }));
    expect(
      screen.queryByRole('complementary', { name: '伴随四色图' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开伴随图' }));
    expect(world.style.transform).toBe(transform);
    fireEvent.click(await graph.findByRole('button', { name: '重新跟随' }));
    expect(viewport).toHaveAttribute('data-camera-mode', 'auto');
  });

  it.each(['OpenAPI 契约', '业务概念词典'])(
    'R03 restores the chosen step and search after debugging from %s',
    async (source) => {
      const model = createReadyChainStoryFixture();
      const api = readyProject(model);
      vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
        async (input) => ({
          success: true,
          analysis: await livePreviewOf({
            ...api.agentMock.liveModel()!,
            ...input,
          }),
        }),
      );
      const invoke = vi.spyOn(api.chainDebug, 'invoke');
      render(<EditorScreen rootPath="/models/procurement" />);
      await readyCanvas();
      const contract = source === 'OpenAPI 契约';
      fireEvent.keyDown(window, { key: contract ? 'e' : '1', metaKey: true });
      const dialog = contract
        ? within(await screen.findByRole('dialog', { name: '交付中心' }))
        : await openGlossaryList();
      if (contract) {
        selectWorkbenchTab('OpenAPI 3.1 契约');
        fireEvent.click(await dialog.findByRole('radio', { name: '按故事' }));
      } else {
        fireEvent.click(dialog.getByRole('button', { name: '工程信息' }));
      }
      const name = contract ? '搜索契约' : '搜索列表';
      fireEvent.change(dialog.getByRole('searchbox', { name }), {
        target: { value: '交付请求' },
      });
      const action = await dialog.findByRole('button', {
        name: contract ? '打开联调' : '链式联调',
      });
      if (action.hasAttribute('aria-haspopup')) {
        fireEvent.keyDown(action, { key: 'Enter' });
        fireEvent.click(
          await screen.findByRole('menuitem', { name: /第 2 步 交付请求/ }),
        );
      } else fireEvent.click(action);
      const drawer = within(
        await screen.findByRole('dialog', { name: '链式联调' }),
      );
      if (contract) {
        expect(
          drawer.getByRole('combobox', { name: '联调步骤' }),
        ).toHaveTextContent('02 · 交付请求');
      } else {
        const preview = await drawer.findByRole('region', {
          name: '请求与响应示例',
        });
        expect(within(preview).getByText('示例 · 未执行')).toBeVisible();
        expect(preview).toHaveTextContent('contractId');
        expect(drawer.queryByRole('combobox', { name: '联调步骤' })).toBeNull();
        expect(drawer.queryByRole('button', { name: '重置会话' })).toBeNull();
        expect(
          drawer.queryByRole('button', { name: /正向联调|运行/ }),
        ).toBeNull();
        fireEvent.keyDown(preview, { key: 'Enter', metaKey: true });
      }
      fireEvent.click(
        drawer.getByRole('button', {
          name: contract ? '返回 OpenAPI 契约' : '返回概念词典',
        }),
      );
      expect(await screen.findByRole('searchbox', { name })).toHaveValue(
        '交付请求',
      );
      if (!contract) {
        const returned = within(await findGlossary());
        expect(
          returned.getByRole('button', { name: '工程信息' }),
        ).toHaveAttribute('aria-pressed', 'true');
      }
      expect(invoke).not.toHaveBeenCalled();
      expect(api.calls.persistence).toHaveLength(0);
    },
  );

  it('G4 finds a receipt by the other party and returns from the chosen repeated instance', async () => {
    const model = createDesktopStoryFixture();
    const primary = model.stories[0]!;
    const party = model.entities.find(
      ({ id }) => id === primary.steps[0]!.targetActorRef,
    )!;
    model.stories.push({
      ...structuredClone(primary),
      id: 'second-procurement',
      title: '第二条采购故事',
    });
    const api = readyProject(model);
    const invoke = vi.spyOn(api.chainDebug, 'invoke');
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = await openGlossaryList();
    fireEvent.change(glossary.getByRole('searchbox', { name: '搜索列表' }), {
      target: { value: party.label },
    });
    const request = glossary
      .getByRole('rowheader', { name: /交付请求/ })
      .closest('tr')!;
    fireEvent.keyDown(
      within(request).getByRole('button', { name: '查看故事' }),
      { key: 'Enter' },
    );
    const options = within(await screen.findByRole('menu'));
    expect(
      options.getAllByRole('menuitem', { name: /第 2 步.*交付请求/ }),
    ).toHaveLength(2);
    fireEvent.click(
      options.getByRole('menuitem', { name: /第二条采购故事.*第 2 步/ }),
    );
    const story = within(
      await screen.findByRole('region', { name: '业务故事' }),
    );
    expect(
      await story.findByRole('heading', { name: '第二条采购故事' }),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        story
          .getByLabelText('故事阅读区')
          .querySelector('[aria-current="step"]'),
      ).toHaveAttribute('data-story-step', '2'),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '返回概念词典' }),
    );
    expect(
      await screen.findByRole('searchbox', { name: '搜索列表' }),
    ).toHaveValue(party.label);
    expect(invoke).not.toHaveBeenCalled();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('locates a list object on the canvas and restores the same list row', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const glossary = await openGlossaryList();
    fireEvent.change(glossary.getByRole('searchbox', { name: '搜索列表' }), {
      target: { value: '采购协议' },
    });
    fireEvent.click(
      glossary.getByRole('button', { name: '在画布定位 采购协议' }),
    );

    await waitFor(() =>
      expect(
        container.querySelector('[data-region="canvas-viewport"]'),
      ).not.toBeNull(),
    );
    expect(screen.queryByRole('dialog', { name: '业务概念词典' })).toBeNull();
    await waitFor(() => {
      const agreement = screen.getByRole('button', { name: /^采购协议（/ });
      expect(agreement).toHaveAttribute('aria-pressed', 'true');
      expect(agreement).toHaveFocus();
    });
    fireEvent.click(
      await screen.findByRole('button', { name: '返回概念词典' }),
    );
    const returned = within(await findGlossary());
    expect(returned.getByRole('searchbox', { name: '搜索列表' })).toHaveValue(
      '采购协议',
    );
    const row = (
      await returned.findByRole('button', { name: '采购协议' })
    ).closest('tr');
    await waitFor(() => expect(row).toHaveFocus());
  });
});
