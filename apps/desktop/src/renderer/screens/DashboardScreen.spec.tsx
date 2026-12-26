import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { version } from '../../../package.json';
import { AiConfigurationProvider } from '../state/AiConfiguration';
import { DashboardScreen } from './DashboardScreen';
import {
  aiConfigStatus,
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createEmptyDomainModel } from '@evidence/schema';

const source = '客户提交开通申请，服务商出具开通确认函。';
const baseDir = '/Users/user/Documents/EvidenceProjects';
const suggestedPath = baseDir + '/新履约模型';
const created = (rootPath: string) => ({
  success: true as const,
  project: projectSummary({ rootPath, name: '新履约模型' }),
  document: createEmptyDomainModel(),
});
const renderWithAi = () =>
  render(
    <AiConfigurationProvider>
      <DashboardScreen />
    </AiConfigurationProvider>,
  );

it('shows the composer, featured starters and standalone templates before the first project', async () => {
  installDesktopApi({ projects: [] });
  renderWithAi();
  expect(
    await screen.findByRole('heading', {
      name: '从业务原文开始构建你的履约模型',
    }),
  ).toBeVisible();
  expect(screen.getByRole('textbox', { name: '业务原文' })).toBeVisible();
  expect(
    screen.queryByRole('region', { name: '最近打开的项目' }),
  ).not.toBeInTheDocument();
  const templates = within(
    screen.getByRole('region', { name: '从业务模式开始' }),
  );
  expect(
    templates.getByRole('article', { name: '商品询价采购' }),
  ).toBeVisible();
  expect(templates.queryByRole('article', { name: '货运派单' })).toBeNull();
  expect(
    templates.getByRole('button', {
      name: /专栏订阅与断更补偿.*24 业务对象 · 4 规则/,
    }),
  ).toBeVisible();
  expect(templates.getByRole('button', { name: /服务蓝图起点/ })).toBeVisible();
  expect(
    within(screen.getByRole('contentinfo')).getByText(
      `v${version} · 履约建模法`,
    ),
  ).toBeVisible();
  expect(
    await screen.findByText(
      '从业务材料起草履约主线，标出待拍板事项与争议举证。',
    ),
  ).toBeVisible();
});

it('previews evidence, conflicts and missing terms without changing the source or selecting a template', async () => {
  const api = installDesktopApi({ projects: [] });
  renderWithAi();
  const input = await screen.findByRole('textbox', { name: '业务原文' });
  const rental = '先询价租设备，按月结算用量，退租检查后退押金';
  fireEvent.change(input, { target: { value: rental } });
  const preview = within(
    await screen.findByRole('region', { name: '本地匹配建议' }),
  );
  fireEvent.click(preview.getByText(/查看匹配依据/));
  expect(preview.getByText(/命中「按月结算」/)).toBeVisible();
  expect(preview.getByText(/押金由谁收取/)).toBeVisible();
  expect(preview.getByText(/最终价格以报价/)).toBeVisible();
  expect(input).toHaveValue(rental);
  fireEvent.change(input, {
    target: { value: '原本要求报价，现已无需报价，直接签约' },
  });
  expect(await screen.findByText(/说法不一致/)).toBeInTheDocument();
  expect(
    within(screen.getByRole('region', { name: '本地匹配建议' })).queryByText(
      '商品询价采购',
    ),
  ).toBeNull();
  fireEvent.change(input, { target: { value: '整理海洋声呐航迹' } });
  expect(await screen.findByText(/仍可按原文起草/)).toBeVisible();
  expect(screen.getByRole('button', { name: '开始 AI 起草' })).toBeEnabled();
  expect(api.calls.create).toEqual([]);
});

it('filters by several patterns, offers related examples and opens a combined draft without a full template', async () => {
  const api = installDesktopApi({ projects: [projectSummary()] });
  const start = vi.spyOn(api.projects, 'startDraft');
  render(<DashboardScreen />);
  fireEvent.click(
    await screen.findByRole('button', { name: /全部 .* 个范式/ }),
  );
  const catalog = within(
    screen.getByRole('region', { name: '从业务模式开始' }),
  );
  expect(catalog.getByRole('article', { name: '货运派单' })).toBeVisible();
  fireEvent.click(catalog.getByRole('button', { name: '询价报价' }));
  expect(catalog.queryByRole('article', { name: '货运派单' })).toBeNull();
  expect(
    catalog.getByRole('button', { name: /填入示例 · 设计外包结款/ }),
  ).toBeVisible();
  fireEvent.click(catalog.getByRole('button', { name: '周期计费' }));
  expect(catalog.getByText(/可直接组合起草/)).toBeVisible();
  fireEvent.click(catalog.getByRole('button', { name: '按所选模式起草' }));
  const input = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: '业务原文',
  });
  expect(input).toHaveFocus();
  expect(input.value).toMatch(/询价报价.*\n周期计费/);
  expect(start).not.toHaveBeenCalled();
  const original = input.value;
  fireEvent.click(screen.getByRole('button', { name: '打开草稿' }));
  await waitFor(() =>
    expect(start).toHaveBeenCalledWith(
      expect.objectContaining({ initialPrompt: original, startAiDraft: false }),
    ),
  );
});

it('keeps typed material until replacement is confirmed and opens only the chosen reference', async () => {
  const api = installDesktopApi({ projects: [] });
  render(<DashboardScreen />);
  const input = await screen.findByRole('textbox', { name: '业务原文' });
  fireEvent.change(input, { target: { value: source } });
  const card = within(screen.getByRole('article', { name: '保险理赔' }));
  expect(card.queryByRole('button', { name: /使用模板/ })).toBeNull();
  fireEvent.click(card.getByRole('button', { name: /查看案例/ }));
  expect(api.calls.openExample).toEqual(['insurance-settlement']);
  const fill = card.getByRole('button', { name: /填入主线/ });
  fireEvent.click(fill);
  fireEvent.click(screen.getByRole('button', { name: '保留原文' }));
  expect(input).toHaveValue(source);
  fireEvent.click(fill);
  fireEvent.click(screen.getByRole('button', { name: '替换原文' }));
  expect((input as HTMLTextAreaElement).value).toContain('保单生效');
  expect(api.calls.create).toEqual([]);
});

it('preselects a business template and lets the user change the starting model', async () => {
  const api = installDesktopApi({
    projects: [],
    createResult: created(suggestedPath),
  });
  render(<DashboardScreen />);
  fireEvent.click(
    await screen.findByRole('button', { name: /使用模板 · 专栏订阅/ }),
  );
  const picker = screen.getByRole('combobox', { name: '起点模板' });
  expect(picker).toHaveTextContent('专栏订阅');
  fireEvent.keyDown(picker, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: /服务蓝图起点/ }));
  await screen.findByText(/EvidenceProjects\/新履约模型/);
  fireEvent.click(screen.getByRole('button', { name: '创建并打开工作台' }));
  await waitFor(() =>
    expect(api.calls.create).toMatchObject([
      { templateId: 'service_blueprint' },
    ]),
  );
});

it('clicks the whole recent project row to enter the workbench', async () => {
  const project = projectSummary({
    rootPath: '/Users/user/workspace/procurement',
  });
  const api = installDesktopApi({
    projects: [project],
    openResult: {
      success: true,
      project,
      document: createEmptyDomainModel(),
      issues: [],
    },
  });
  render(<DashboardScreen />);
  const card = await screen.findByRole('button', {
    name: /打开工作台：商品采购/,
  });
  expect(card).toHaveTextContent('12 对象 · 8 关系 · 3 规则');
  expect(card).toHaveTextContent('上次打开');
  expect(card).toHaveTextContent('~/workspace/procurement');
  expect(
    screen.queryByRole('textbox', { name: '业务原文' }),
  ).not.toBeInTheDocument();
  fireEvent.click(within(card).getByText('~/workspace/procurement'));
  await waitFor(() =>
    expect(api.calls.openEditorWindow).toEqual([project.rootPath]),
  );
  expect(api.calls.open).toEqual([project.rootPath]);
});

it('filters by name and path, and navigates usable projects from the search box', async () => {
  const missing = projectSummary({
    name: '已失效',
    rootPath: '/missing',
    exists: false,
  });
  const warehouse = projectSummary({
    name: '仓储履约',
    rootPath: '/models/warehouse',
  });
  const api = installDesktopApi({
    projects: [missing, projectSummary(), warehouse],
  });
  render(<DashboardScreen />);
  const search = await screen.findByRole('searchbox', { name: '搜索最近项目' });
  fireEvent.keyDown(window, { key: 'f', ctrlKey: true });
  expect(search).toHaveFocus();
  fireEvent.change(search, { target: { value: '仓储' } });
  expect(screen.getAllByRole('button', { name: /打开工作台：/ })).toHaveLength(
    1,
  );
  fireEvent.change(search, { target: { value: 'warehouse' } });
  expect(
    screen.getByRole('button', { name: '打开工作台：仓储履约' }),
  ).toBeVisible();
  fireEvent.change(search, { target: { value: 'unmatched' } });
  expect(screen.getByText('没有符合搜索条件的项目。')).toBeVisible();
  fireEvent.change(search, { target: { value: '' } });
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  fireEvent.keyDown(search, { key: 'Enter' });
  await waitFor(() => expect(api.calls.open).toEqual([warehouse.rootPath]));
});

it('removes an invalid directory without opening it and returns to cold start when the list is empty', async () => {
  const api = installDesktopApi({
    projects: [projectSummary({ exists: false })],
  });
  const remove = vi.spyOn(api.projects, 'removeRecent');
  render(<DashboardScreen />);
  expect(await screen.findByText('目录不存在')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /打开工作台：/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /一键清理/ }));
  expect(
    await screen.findByRole('heading', {
      name: '从业务原文开始构建你的履约模型',
    }),
  ).toBeVisible();
  expect(remove).toHaveBeenCalledOnce();
  expect(remove).toHaveBeenCalledWith('/models/procurement');
  expect(api.calls.open).toEqual([]);
});

it.each(['metaKey', 'ctrlKey'])(
  'opens the local picker with %s+O without stacking another picker',
  async (modifier) => {
    const api = installDesktopApi({
      dialogResult: { success: true, rootPath: '/models/warehouse' },
    });
    render(<DashboardScreen />);
    const button = screen.getByRole('button', { name: '打开本地项目' });
    fireEvent.keyDown(window, { key: 'o', [modifier]: true });
    expect(button).toBeDisabled();
    fireEvent.keyDown(window, { key: 'o', [modifier]: true });
    expect(api.calls.showOpenDialog).toBe(1);
    await waitFor(() => expect(button).toBeEnabled());
    expect(api.calls.open).toEqual(['/models/warehouse']);
  },
);

it('expands on the AI shortcut, preserves the draft on collapse, and starts AI without a directory dialog', async () => {
  const api = installDesktopApi({
    projects: [projectSummary()],
    createResult: created(suggestedPath),
  });
  const open = vi.spyOn(api.projects, 'startDraft');
  renderWithAi();
  await screen.findByRole('button', { name: '展开' });
  fireEvent.keyDown(window, { key: 'i', metaKey: true });
  const input = screen.getByRole('textbox', { name: '业务原文' });
  expect(input).toHaveFocus();
  fireEvent.change(input, { target: { value: source } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(api.calls.open).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: '收起' }));
  const expand = screen.getByRole('button', { name: '展开' });
  expect(expand).toHaveFocus();
  fireEvent.click(expand);
  const reopened = screen.getByRole('textbox', { name: '业务原文' });
  expect(reopened).toHaveValue(source);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '开始 AI 起草' })).toBeEnabled(),
  );
  fireEvent.keyDown(reopened, { key: 'Enter', metaKey: true });
  await waitFor(() =>
    expect(open).toHaveBeenCalledWith({
      name: '新履约模型',
      initialPrompt: source,
      startAiDraft: true,
    }),
  );
  expect(api.calls.create).toEqual([]);
  expect(api.calls.showCreateDialog).toBe(0);
});

it('hands the chosen guided modeling intent and original material to the editor', async () => {
  const api = installDesktopApi({ createResult: created(suggestedPath) });
  const startDraft = vi.spyOn(api.projects, 'startDraft');
  renderWithAi();
  const input = await screen.findByRole('textbox', { name: '业务原文' });
  fireEvent.change(input, { target: { value: source } });
  fireEvent.click(screen.getByRole('radio', { name: '引导式建模' }));
  expect(startDraft).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: '开始引导' }));
  await waitFor(() =>
    expect(startDraft).toHaveBeenCalledWith({
      name: '新履约模型',
      initialPrompt: source,
      startAiDraft: true,
      guidedModeling: true,
    }),
  );
});

it('keeps the draft when configuring AI and hands the text off without auto-sending when AI is unavailable', async () => {
  const api = installDesktopApi({ createResult: created(suggestedPath) });
  api.aiConfig.getStatus = async () =>
    aiConfigStatus({
      isConfigured: false,
      builtinConfigured: false,
      activeProviderId: null,
      activeModelId: null,
      activeModelName: null,
      thinkingLevel: 'off',
      availableModels: [],
    });
  const open = vi.spyOn(api.projects, 'startDraft');
  renderWithAi();
  const configure = await screen.findByRole('button', { name: '立即配置' });
  fireEvent.change(screen.getByRole('textbox', { name: '业务原文' }), {
    target: { value: source },
  });
  configure.focus();
  fireEvent.click(configure);
  const settings = screen.getByRole('dialog', { name: '设置' });
  fireEvent.keyDown(settings, { key: 'Escape' });
  await waitFor(() => expect(configure).toHaveFocus());
  expect(screen.getByRole('textbox', { name: '业务原文' })).toHaveValue(source);
  fireEvent.click(screen.getByRole('button', { name: '忽略' }));
  expect(screen.queryByText('AI 尚未配置。')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '打开草稿' }));
  await waitFor(() =>
    expect(open).toHaveBeenCalledWith({
      name: '新履约模型',
      initialPrompt: source,
      startAiDraft: false,
    }),
  );
});

const fileTransfer = (file: File, isDirectory = false) => ({
  types: ['Files'],
  files: [file],
  dropEffect: 'none',
  items: [{ kind: 'file', webkitGetAsEntry: () => ({ isDirectory }) }],
});

it('drops a document anywhere to load it, without creating a project', async () => {
  const api = installDesktopApi({ projects: [projectSummary()] });
  render(<DashboardScreen />);
  await screen.findByRole('button', { name: '展开' });
  const dataTransfer = fileTransfer(new File([source], 'terms.md'));
  fireEvent.dragEnter(window, { dataTransfer });
  expect(screen.getByText('放下业务文档或项目目录')).toBeVisible();
  fireEvent.drop(window, { dataTransfer });
  expect(await screen.findByText('已载入原文：terms.md')).toBeVisible();
  expect(screen.getByRole('textbox', { name: '业务原文' })).toHaveValue(source);
  expect(
    screen.getByText('放下业务文档或项目目录').closest('[role="status"]'),
  ).toHaveAttribute('aria-hidden', 'true');
  expect(api.calls.create).toEqual([]);
});

it('loads a selected text file and lets a preset replace it without creating a project', async () => {
  const api = installDesktopApi({ projects: [] });
  const { container } = render(<DashboardScreen />);
  const input = await screen.findByRole('textbox', { name: '业务原文' });
  const picker =
    container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const openPicker = vi.spyOn(picker, 'click');
  fireEvent.click(screen.getByRole('button', { name: '选择或拖入文件' }));
  expect(openPicker).toHaveBeenCalledOnce();
  expect(picker.accept.split(',')).toEqual(
    expect.arrayContaining(['.md', '.txt', '.docx']),
  );
  fireEvent.change(picker, {
    target: { files: [new File([source], 'terms.txt')] },
  });
  expect(await screen.findByText('已载入原文：terms.txt')).toBeVisible();
  expect(input).toHaveValue(source);

  const softwarePurchase = screen.getByRole('button', { name: '软件采购开通' });
  const designOutsourcing = screen.getByRole('button', {
    name: '设计外包结款',
  });
  const coachingBooking = screen.getByRole('button', { name: '私教约课改期' });
  expect(softwarePurchase).toBeVisible();
  expect(designOutsourcing).toBeVisible();
  expect(coachingBooking).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /^合同条款：.*采购$/ }),
  ).toBeNull();
  expect(screen.queryByRole('button', { name: /^服务蓝图.*表格$/ })).toBeNull();

  fireEvent.click(softwarePurchase);
  expect((input as HTMLTextAreaElement).value).toContain(
    '我们给企业客户卖年费软件',
  );
  expect(input).toHaveFocus();
  expect(screen.queryByText('已载入原文：terms.txt')).not.toBeInTheDocument();

  fireEvent.click(designOutsourcing);
  expect(input).toHaveValue(
    '客户找我们做官网改版，先聊需求出报价和排期。谈拢后客户先付一半定金我们才开工，设计稿做完发给客户看，最多免费大改两轮，客户确认定稿后再结尾款，我们再交源文件。如果做到一半客户说不做了，定金不退；要是我们延期交稿，就按天扣尾款。',
  );
  fireEvent.click(coachingBooking);
  expect(input).toHaveValue(
    '会员在小程序上约私教课，选好教练和时间段就会先扣掉一次课次。上课前一天以上可以免费改期或取消，临时放鸽子的话课次就不退了。如果教练临时有事来不了，除了把课次退回，还要补送会员一张体验券。',
  );
  expect(api.calls.create).toEqual([]);
});

it.each([
  ['设备分批交付验收', ['沿用这张单', '对应的签收单', '免费换货']],
  ['协议价月结对账', ['目录单价', '逐笔核销', '滞纳金']],
  ['第三方担保发货', ['不另行签发到账确认', '48 小时', '原路退款']],
])(
  'starts an AI draft with the %s preset unchanged',
  async (label, details) => {
    const api = installDesktopApi({
      projects: [],
      createResult: created(suggestedPath),
    });
    const startDraft = vi.spyOn(api.projects, 'startDraft');
    renderWithAi();
    const preset = await screen.findByRole('button', { name: label });
    fireEvent.click(preset);
    const input = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: '业务原文',
    });
    expect(input).toHaveFocus();
    for (const detail of details) expect(input.value).toContain(detail);
    expect(startDraft).not.toHaveBeenCalled();

    const initialPrompt = input.value;
    fireEvent.click(screen.getByRole('button', { name: '开始 AI 起草' }));
    await waitFor(() =>
      expect(startDraft).toHaveBeenCalledWith({
        name: '新履约模型',
        initialPrompt,
        startAiDraft: true,
      }),
    );
  },
);

it('opens a dropped project directory and surfaces invalid workspaces without opening an editor', async () => {
  const api = installDesktopApi({
    openResult: { success: false, error: '找不到 .evidence/model/model.json' },
  });
  api.system.getPathForFile = () => '/local/project';
  render(<DashboardScreen />);
  await screen.findByRole('textbox', { name: '业务原文' });
  const dropProject = async () => {
    const dataTransfer = fileTransfer(new File([], 'project'), true);
    await waitFor(() => {
      fireEvent.dragOver(window, { dataTransfer });
      expect(dataTransfer.dropEffect).toBe('copy');
    });
    fireEvent.drop(window, { dataTransfer });
  };
  await dropProject();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '找不到 .evidence/model/model.json',
  );
  expect(api.calls.open).toEqual(['/local/project']);
  expect(api.calls.openEditorWindow).toEqual([]);
  expect(api.calls.showOpenDialog).toBe(0);
  api.projects.open = async () => ({
    success: true,
    project: projectSummary({ rootPath: '/local/project' }),
    document: createEmptyDomainModel(),
    issues: [],
  });
  await dropProject();
  await waitFor(() =>
    expect(api.calls.openEditorWindow).toEqual(['/local/project']),
  );
});

it('preselects the card template and creates directly at the suggested path for the edited name', async () => {
  const api = installDesktopApi({
    createResult: created(baseDir + '/采购履约模型'),
  });
  render(<DashboardScreen />);
  fireEvent.click(await screen.findByRole('button', { name: /空白模型/ }));
  const dialog = within(screen.getByRole('dialog', { name: '新建履约模型' }));
  expect(dialog.getByRole('combobox', { name: '起点模板' })).toHaveTextContent(
    '空白模型',
  );
  fireEvent.change(dialog.getByLabelText('模型名称'), {
    target: { value: '采购履约模型' },
  });
  expect(
    await dialog.findByText('~/Documents/EvidenceProjects/采购履约模型'),
  ).toBeVisible();
  fireEvent.click(dialog.getByRole('button', { name: '创建并打开工作台' }));
  await waitFor(() =>
    expect(api.calls.openEditorWindow).toEqual([baseDir + '/采购履约模型']),
  );
  expect(api.calls.create).toEqual([
    {
      targetPath: baseDir + '/采购履约模型',
      createDirectory: true,
      name: '采购履约模型',
      templateId: 'blank',
    },
  ]);
  expect(api.calls.showCreateDialog).toBe(0);
});

it('opens the directory dialog only on change-location and blocks other app shortcuts while creating', async () => {
  const targetPath = '/models/manual';
  const api = installDesktopApi({
    createDialogResult: { success: true, targetPath },
    createResult: created(targetPath),
  });
  renderWithAi();
  await screen.findByRole('button', { name: '自定义新建' });
  fireEvent.keyDown(window, { key: 'n', ctrlKey: true });
  const modal = screen.getByRole('dialog', { name: '新建履约模型' });
  fireEvent.keyDown(modal, { key: 'o', metaKey: true });
  fireEvent.keyDown(modal, { key: ',', metaKey: true });
  expect(api.calls.showOpenDialog).toBe(0);
  expect(
    screen.queryByRole('dialog', { name: '设置' }),
  ).not.toBeInTheDocument();
  fireEvent.click(within(modal).getByRole('button', { name: '更改位置' }));
  expect(await within(modal).findByText(targetPath)).toBeVisible();
  fireEvent.click(
    within(modal).getByRole('button', { name: '创建并打开工作台' }),
  );
  await waitFor(() => expect(api.calls.openEditorWindow).toEqual([targetPath]));
  expect(api.calls.create).toEqual([
    { targetPath, name: '新履约模型', templateId: 'procurement' },
  ]);
  expect(api.calls.showCreateDialog).toBe(1);
});

it('displays starter load errors and saves the footer launch preference', async () => {
  const api = installDesktopApi({ projects: [projectSummary()] });
  api.projects.listTemplates = async () => ({
    success: false,
    error: '模板不可用。',
  });
  const update = vi.spyOn(api.settings, 'updateAppPreferences');
  renderWithAi();
  expect(await screen.findByRole('alert')).toHaveTextContent('模板不可用。');
  expect(
    screen.getByRole('button', { name: /打开工作台：商品采购/ }),
  ).toBeEnabled();
  const reopen = screen.getByRole('button', { name: '启动时恢复上次项目' });
  expect(reopen).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(reopen);
  await waitFor(() => expect(reopen).toHaveAttribute('aria-pressed', 'true'));
  expect(update).toHaveBeenCalledWith({ reopenLastProject: true });
  fireEvent.keyDown(window, { key: ',', metaKey: true });
  expect(screen.getByRole('dialog', { name: '设置' })).toBeVisible();
});
