import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { version } from '../../../package.json';
import { AiConfigurationProvider } from '../state/AiConfiguration';

import { DashboardScreen } from './DashboardScreen';
import {
  aiConfigStatus,
  installDesktopApi,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';

describe('DashboardScreen', () => {
  it('returns focus and keeps the draft text after closing AI settings', async () => {
    const api = installDesktopApi();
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
    render(
      <AiConfigurationProvider>
        <DashboardScreen />
      </AiConfigurationProvider>,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '导入原文并 AI 起草' }),
    );
    fireEvent.change(screen.getByLabelText('业务原文'), {
      target: { value: '本地原文' },
    });
    const trigger = screen.getByRole('button', { name: '配置模型' });
    trigger.focus();
    fireEvent.click(trigger);
    const settings = screen.getByRole('dialog', { name: 'AI 模型与服务配置' });
    expect(
      screen.queryByRole('dialog', { name: '从业务文档导入并 AI 起草' }),
    ).toBeNull();
    fireEvent.keyDown(settings, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.getByLabelText('业务原文')).toHaveValue('本地原文');
  });
  it('explains the empty state and where models live', async () => {
    installDesktopApi({ projects: [] });

    render(<DashboardScreen />);

    expect(await screen.findByText('还没有打开过模型')).toBeInTheDocument();
    expect(screen.getByText('.evidence/model/')).toBeInTheDocument();
  });

  it('lists real counts and highlights only the most recent project', async () => {
    installDesktopApi({
      projects: [
        projectSummary(),
        projectSummary({
          rootPath: '/models/warehouse',
          name: '仓储履约',
          entityCount: 5,
          ruleCount: 0,
        }),
      ],
    });

    render(<DashboardScreen />);

    const recents = screen.getByRole('region', { name: '最近打开的项目' });
    const cards = await within(recents).findAllByRole('listitem');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('12 个业务对象 · 3 条业务规则');
    expect(cards[0]).toHaveTextContent('最近打开');
    expect(cards[1]).toHaveTextContent('5 个业务对象 · 0 条业务规则');
    expect(cards[1]).not.toHaveTextContent('最近打开');
    expect(within(recents).getByText(/共 2 个项目/)).toBeInTheDocument();
    const quickStart = screen.getByRole('region', {
      name: '快速开始与智能摄取',
    });
    expect(
      within(quickStart).getByRole('button', { name: /空白模型/ }),
    ).toBeInTheDocument();
  });

  it('opens a recent project in a new editor window', async () => {
    const api = installDesktopApi({ projects: [projectSummary()] });

    render(<DashboardScreen />);

    fireEvent.click(
      await screen.findByRole('button', { name: /打开工作台：商品采购/ }),
    );

    await waitFor(() => {
      expect(api.calls.openEditorWindow).toEqual(['/models/procurement']);
    });
    expect(api.calls.open).toEqual(['/models/procurement']);
  });

  it('surfaces parse errors instead of opening a broken tree', async () => {
    const api = installDesktopApi({
      projects: [projectSummary()],
      openResult: { success: false, error: 'model.json 无法解析。' },
    });

    render(<DashboardScreen />);

    fireEvent.click(
      await screen.findByRole('button', { name: /打开工作台：商品采购/ }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'model.json 无法解析。',
    );
    expect(
      screen.getByRole('button', { name: /打开工作台：商品采购/ }),
    ).toBeEnabled();
    expect(api.calls.openEditorWindow).toEqual([]);
  });

  it('opens the folder picker before touching the project store', async () => {
    const api = installDesktopApi({
      dialogResult: { success: true, rootPath: '/models/warehouse' },
    });

    render(<DashboardScreen />);

    fireEvent.click(screen.getByRole('button', { name: '打开本地项目' }));

    await waitFor(() => {
      expect(api.calls.showOpenDialog).toBe(1);
    });
    expect(api.calls.open).toEqual(['/models/warehouse']);
  });

  it.each(['metaKey', 'ctrlKey'])(
    'opens the picker with %s+O and does not stack a second picker',
    async (modifier) => {
      const api = installDesktopApi();
      render(<DashboardScreen />);
      const openButton = screen.getByRole('button', { name: '打开本地项目' });

      fireEvent.keyDown(window, { key: 'o', [modifier]: true });
      expect(openButton).toBeDisabled();
      fireEvent.keyDown(window, { key: 'o', [modifier]: true });
      expect(api.calls.showOpenDialog).toBe(1);

      await waitFor(() => expect(openButton).toBeEnabled());
      expect(api.calls.open).toEqual([]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('does not intercept the open shortcut while an existing dialog is shown', async () => {
    const api = installDesktopApi();
    render(<DashboardScreen />);
    fireEvent.click(screen.getByRole('button', { name: '导入原文并 AI 起草' }));
    const dialog = await screen.findByRole('dialog', {
      name: '从业务文档导入并 AI 起草',
    });

    fireEvent.keyDown(dialog, { key: 'o', metaKey: true });

    expect(api.calls.showOpenDialog).toBe(0);
  });

  it('shows template loading failures without breaking recent projects', async () => {
    const api = installDesktopApi({ projects: [projectSummary()] });
    api.projects.listTemplates = async () => ({
      success: false,
      error: '模板不可用。',
    });

    render(<DashboardScreen />);

    expect(await screen.findByRole('alert')).toHaveTextContent('模板不可用。');
    expect(screen.getByRole('button', { name: '新建业务模型' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /打开工作台：商品采购/ }),
    ).toBeEnabled();
  });

  it('shows the package version and opens settings from the real AI status', async () => {
    const api = installDesktopApi();
    api.aiConfig.getStatus = async () =>
      aiConfigStatus({
        isConfigured: true,
        activeProviderId: 'magpie',
        activeModelId: 'routing/flash',
        activeModelName: 'Flash Gateway',
        thinkingLevel: 'off',
        availableModels: [],
      });

    render(
      <AiConfigurationProvider>
        <DashboardScreen />
      </AiConfigurationProvider>,
    );

    expect(
      screen.getByText(`v${version} · Fulfillment Modeling`),
    ).toBeInTheDocument();
    fireEvent.click(
      await screen.findByRole('button', { name: '配置大模型：Flash Gateway' }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'AI 模型与服务配置' }),
    ).toBeInTheDocument();
  });
});

describe('DashboardScreen starters', () => {
  it('offers the lecture cases on the empty screen', async () => {
    installDesktopApi({ projects: [] });

    render(<DashboardScreen />);

    expect(await screen.findByText('公对公商品采购履约')).toBeInTheDocument();
    expect(
      screen.getByText(
        '询价与报价、采购协议，加上发货、支付、开票三组履约项与对应凭证。',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('空白模型')).toBeInTheDocument();
  });

  it('preselects the blank template from its own card', async () => {
    installDesktopApi({ projects: [projectSummary()] });
    render(<DashboardScreen />);

    fireEvent.click(await screen.findByRole('button', { name: /空白模型/ }));

    const dialog = screen.getByRole('dialog', { name: '新建履约模型' });
    expect(
      within(dialog).getByRole('radio', { name: /空白模型/ }),
    ).toHaveAttribute('aria-checked', 'true');
  });

  it('creates a project from a starter card and opens the editor', async () => {
    const api = installDesktopApi({
      projects: [],
      createDialogResult: {
        success: true,
        targetPath: '/models/new-procurement',
      },
      createResult: {
        success: true,
        project: projectSummary({
          rootPath: '/models/new-procurement',
          modelDirectory: '/models/new-procurement/.evidence/model',
          name: '采购履约模型',
        }),
        document: { manifest: {} } as never,
      },
    });

    render(<DashboardScreen />);

    fireEvent.click(
      await screen.findByRole('button', { name: /公对公商品采购履约/ }),
    );

    const nameInput = await screen.findByLabelText('模型名称');

    fireEvent.change(nameInput, { target: { value: '采购履约模型' } });
    fireEvent.click(screen.getByText('选择位置并创建'));

    await waitFor(() => {
      expect(api.calls.create).toEqual([
        {
          targetPath: '/models/new-procurement',
          name: '采购履约模型',
          templateId: 'procurement',
        },
      ]);
    });
    expect(api.calls.showCreateDialog).toBe(1);
    expect(api.calls.openEditorWindow).toEqual(['/models/new-procurement']);
    expect(
      await screen.findByText('/models/new-procurement'),
    ).toBeInTheDocument();
  });

  it('starts from the header button with the recommended starter', async () => {
    const api = installDesktopApi({ projects: [] });

    render(<DashboardScreen />);

    await screen.findByText('公对公商品采购履约');
    const trigger = screen.getByRole('button', { name: '新建业务模型' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: '新建履约模型' });

    expect(
      within(dialog).getByRole('radio', { name: /公对公商品采购履约/ }),
    ).toHaveAttribute('aria-checked', 'true');
    expect(within(dialog).getByLabelText('模型名称')).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(api.calls.create).toEqual([]);
  });

  it('keeps the dialog open and reports a refused destination', async () => {
    installDesktopApi({
      projects: [],
      createDialogResult: {
        success: true,
        targetPath: '/models/taken',
      },
      createResult: {
        success: false,
        error:
          '目标目录已有模型（.evidence/model/model.json），请直接打开它或换一个目录。',
      },
    });

    render(<DashboardScreen />);

    await screen.findByText('公对公商品采购履约');
    fireEvent.click(screen.getByRole('button', { name: '新建业务模型' }));
    fireEvent.click(await screen.findByText('选择位置并创建'));

    expect(await screen.findByText(/目标目录已有模型/)).toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: '新建履约模型' }),
    ).toBeInTheDocument();
  });

  it('creates a blank workspace and launches the editor with the pasted source', async () => {
    const rootPath = '/models/imported';
    const api = installDesktopApi({
      createDialogResult: { success: true, targetPath: rootPath },
      createResult: {
        success: true,
        project: projectSummary({ rootPath, name: '服务采购', entityCount: 0 }),
        document: { manifest: {} } as never,
      },
    });
    render(<DashboardScreen />);
    fireEvent.click(screen.getByRole('button', { name: '导入原文并 AI 起草' }));
    const dialog = within(
      screen.getByRole('dialog', { name: '从业务文档导入并 AI 起草' }),
    );
    const text = '客户提交开通申请，服务商出具开通确认函。';
    fireEvent.change(dialog.getByLabelText('模型名称'), {
      target: { value: '服务采购' },
    });
    fireEvent.change(dialog.getByLabelText('业务原文'), {
      target: { value: text },
    });
    fireEvent.click(
      dialog.getByRole('button', { name: '创建并在画布中 AI 起草' }),
    );
    expect(
      await screen.findByRole('button', { name: /打开工作台：服务采购/ }),
    ).toBeVisible();
    expect(api.calls.create).toEqual([
      { targetPath: rootPath, name: '服务采购', templateId: 'blank' },
    ]);
    expect(api.calls.openEditorWindow).toEqual([rootPath]);
    expect(api.calls.importedSource).toEqual([text]);
  });
});
