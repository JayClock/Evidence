import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  createDesktopArchitectureFixture,
  createDesktopFixture,
} from '@evidence/desktop-testing';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { chooseOption } from '@evidence/desktop-testing/select';
import { executeOperator } from '@evidence/model-session';
import {
  commandPatch,
  findGlossary,
  readyCanvas,
  readyProject,
  selectCanvasFlow,
} from '../../../tests/editorScreenFixture';
import { EditorScreen } from './EditorScreen';

const editor = <EditorScreen rootPath="/models/procurement" />;
const intentBar = () => {
  fireEvent.keyDown(window, { key: 'l', metaKey: true });
  fireEvent.keyDown(screen.getByRole('button', { name: '建模操作' }), {
    key: 'Enter',
  });
  return within(screen.getByRole('menu', { name: '建模操作' }));
};
const relationActions = () =>
  within(screen.getByRole('group', { name: '关系操作' }));
const entityActions = () =>
  within(screen.getByRole('group', { name: '对象操作' }));
const rename = (label: string, value: string) => {
  fireEvent.click(screen.getByRole('button', { name: '重命名' + label }));
  const popover = within(
    screen.getByRole('dialog', { name: '重命名' + label }),
  );
  const input = popover.getByRole('textbox', { name: label });
  fireEvent.keyDown(input, { key: 'Delete' });
  fireEvent.change(input, { target: { value } });
  fireEvent.click(popover.getByRole('button', { name: '保存' }));
};

describe('direct manipulation in the desktop editor', () => {
  it('reviews AI roleification from a modeled relationship', async () => {
    const document = createDesktopArchitectureFixture();
    const api = readyProject(document);
    const { container } = render(editor);
    await readyCanvas();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(
      container.querySelector('[data-edge-id="relation.carrier-2"]')!,
    );
    expect(api.calls.persistence).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(
      relationActions().getByRole('button', { name: 'AI 角色化隔离' }),
    );
    await screen.findByRole('region', { name: '画布 AI 对话' });
    await waitFor(() =>
      expect(api.calls.prompt).toEqual([
        expect.objectContaining({
          focus: {
            kind: 'relationship',
            edgeId: 'relation.carrier-2',
            inquiry: 'trace',
          },
          text: expect.stringContaining('确认能力角色的业务含义与名称'),
        }),
      ]),
    );
    expect(screen.queryByRole('region', { name: '本轮模型修改' })).toBeNull();
    act(() => {
      api.agentMock.commitPatch(
        commandPatch(document, {
          operator: 'roleify_and_invert_dependency',
          input: {
            targetConfirmationRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
            providerConfirmationRef: '2351bd27-7519-5fc5-a12c-0407bc2b51ca',
            socket: {
              mode: 'create',
              key: 'role.carrier-proof',
              name: 'Carrier Proof',
              label: '承运凭证',
            },
          },
        }),
      );
    });
    const review = await screen.findByRole('region', { name: '本轮模型修改' });
    expect(api.calls.persistence).toHaveLength(1);
    expect(
      within(review).getByText('查看变更').closest('details'),
    ).not.toHaveAttribute('open');
    expect(
      within(review).getByRole('button', { name: '撤回本轮' }),
    ).toBeEnabled();
    const saved = api.calls.persistence.at(-1)?.document;
    const socket = saved?.entities.find(
      (entity) => entity.category === 'role' && entity.kind === 'evidence',
    );
    expect(socket).toMatchObject({
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      label: '承运凭证',
    });
    expect(saved?.relationships).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'references',
          sourceRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
          targetRef: socket?.id,
        }),
        expect.objectContaining({
          kind: 'plays_role',
          sourceRef: '2351bd27-7519-5fc5-a12c-0407bc2b51ca',
          targetRef: socket?.id,
        }),
      ]),
    );
    expect(
      saved?.relationships.some(({ id }) => id === 'relation.carrier-2'),
    ).toBe(false);
  });

  it('selects a node from its context menu without opening a drawer or deleting it by keyboard', async () => {
    const api = readyProject();
    render(editor);
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    const node = screen.getByRole('button', { name: '交付确认（履约确认）' });
    fireEvent.contextMenu(node);
    const menu = within(
      await screen.findByRole('menu', { name: '交付确认的操作' }),
    );
    fireEvent.click(menu.getByRole('menuitem', { name: '选择对象' }));
    expect(entityActions().getByText('交付确认')).toBeVisible();
    for (const key of ['Delete', 'Backspace']) fireEvent.keyDown(node, { key });
    expect(node).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.persistence).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('routes edge labels, cardinality and deletion through the same undo stack and restores the route', async () => {
    const document = createDesktopFixture();
    // Use a supporting reference so deleting it leaves the fulfillment pair intact.
    document.rules = [];
    const modelEdge = {
      type: 'relationship',
      kind: 'references',
      id: 'relation.supporting-agreement',
      sourceRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
      targetRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      label: '合同依据',
    } as const;
    document.relationships.push(modelEdge);
    const api = readyProject(document);
    const { container } = render(editor);
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    const edge = () =>
      container.querySelector(`[data-edge-id="${modelEdge.id}"]`);
    const hit = () =>
      container.querySelector(`[data-edge-hit="${modelEdge.id}"]`)!;
    const saved = () =>
      api.calls.persistence
        .at(-1)
        ?.document.relationships.find((edge) => edge.id === modelEdge.id);
    const route = hit().getAttribute('points');
    fireEvent.click(hit());
    expect(edge()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('dialog')).toBeNull();
    rename('关系名称', '交付验收依据');
    await act(async () => undefined);
    expect(saved()?.label).toBe('交付验收依据');
    const source = relationActions().getByRole('combobox', {
      name: '起点基数',
    });
    const target = relationActions().getByRole('combobox', {
      name: '终点基数',
    });
    chooseOption(source, '1');
    chooseOption(source, '1..*');
    chooseOption(target, '0..1');
    await act(async () => undefined);
    expect(source).toHaveTextContent('1..*');
    expect(target).toHaveTextContent('0..1');
    expect(saved()).toMatchObject({
      sourceCardinality: { min: 1, max: 'many' },
      targetCardinality: { min: 0, max: 1 },
    });
    expect(api.calls.persistence).toHaveLength(4);
    fireEvent.click(
      relationActions().getByRole('button', { name: '删除关系' }),
    );
    await act(async () => undefined);
    expect(saved()).toBeUndefined();
    expect(edge()).toBeNull();
    expect(screen.queryByRole('group', { name: '关系操作' })).toBeNull();
    const notice = (await screen.findByText('已删除关系')).closest(
      '[data-sonner-toast]',
    );
    expect(notice).not.toBeNull();
    fireEvent.click(
      within(notice as HTMLElement).getByRole('button', { name: '撤回' }),
    );
    await act(async () => undefined);
    expect(saved()?.label).toBe('交付验收依据');
    expect(hit()).toHaveAttribute('points', route);
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    await act(async () => undefined);
    expect(edge()).toBeNull();
    expect(api.calls.persistence).toHaveLength(7);
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    await act(async () => undefined);
    fireEvent.click(hit());
    fireEvent.keyDown(hit(), { key: 'Delete' });
    await act(async () => undefined);
    expect(edge()).toBeNull();
    expect(api.calls.persistence).toHaveLength(9);
  });

  it('renames the selected entity and keeps the assigned role read-only', async () => {
    const fixture = createDesktopFixture();
    const request = fixture.entities.find(
      (e) => e.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    const api = readyProject(fixture);
    render(editor);
    await readyCanvas();
    const canvas = within(screen.getByLabelText('履约模型画布'));
    const requestNode = canvas.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    fireEvent.click(requestNode);
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    const badge = within(requestNode).getByLabelText('责任角色：供应方');
    expect(badge).toHaveTextContent('供应方');
    expect(badge).not.toHaveAttribute('tabindex');
    expect(canvas.queryByRole('button', { name: /切换责任角色/ })).toBeNull();
    rename('对象名称', '设备交付请求');
    await act(async () => undefined);
    const savedRequest = () =>
      api.calls.persistence
        .at(-1)!
        .document.entities.find((e) => e.id === request.id)!;
    expect(savedRequest()).toMatchObject({
      label: '设备交付请求',
      name: request.name,
      key: request.key,
    });
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    await act(async () => undefined);
    expect(savedRequest().label).toBe(request.label);
    expect(entityActions().getByText(request.label)).toBeVisible();
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    await act(async () => undefined);
    expect(savedRequest().label).toBe('设备交付请求');
    expect(entityActions().getByText('设备交付请求')).toBeVisible();
  });

  it('jumps from the selection bar to a participating story without leaving engineering', async () => {
    readyProject(createDesktopStoryFixture());
    render(editor);
    await readyCanvas();
    await selectCanvasFlow();
    await screen.findByRole('article', { name: '业务单据' });
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    fireEvent.click(
      screen.getByRole('button', { name: /^交付请求（履约请求）/ }),
    );
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[aria-current="step"]'),
    ).toHaveAttribute('data-story-step', '1');
    fireEvent.keyDown(screen.getByRole('button', { name: '定位关联故事' }), {
      key: 'Enter',
    });
    fireEvent.click(
      await screen.findByRole('menuitem', { name: /采购履约流 · 第 2 步/ }),
    );
    expect(screen.getByRole('radio', { name: '工程视角' })).toBeChecked();
    expect(
      screen
        .getByRole('region', { name: '业务故事' })
        .querySelector('[aria-current="step"]'),
    ).toHaveAttribute('data-story-step', '2');
    expect(screen.queryByRole('dialog', { name: '链式联调' })).toBeNull();
  });

  it('opens the selected participant in the glossary and requires confirmation to delete it', async () => {
    const doc = createDesktopFixture();
    const template = doc.entities.find(
      ({ category, kind }) => category === 'participant' && kind === 'party',
    )!;
    const party = {
      ...template,
      id: 'e2f4752e-65ff-4898-930a-b65abf6323cc',
      label: '备选供应商',
      name: 'Alternate Supplier',
      key: 'party.alternate-supplier',
    };
    doc.entities.push(party);
    const api = readyProject(doc);
    const { container } = render(editor);
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    fireEvent.click(container.querySelector(`[data-node-id="${party.id}"]`)!);
    const trigger = entityActions().getByRole('button', {
      name: '查看概念词典',
    });
    trigger.focus();
    fireEvent.click(trigger);
    const glossary = within(await findGlossary());
    const term = glossary.getByRole('heading', {
      name: party.label,
    });
    await waitFor(() => expect(term).toHaveFocus());
    expect(glossary.queryByRole('button', { name: '查看故事' })).toBeNull();
    fireEvent.click(glossary.getByRole('button', { name: '关闭' }));
    await waitFor(() => expect(trigger).toHaveFocus());
    fireEvent.keyDown(
      entityActions().getByRole('button', { name: '更多操作' }),
      { key: 'ArrowDown' },
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: '删除对象' }));
    const confirm = within(
      await screen.findByRole('alertdialog', {
        name: `删除「${party.label}」？`,
      }),
    );
    expect(api.calls.persistence).toHaveLength(0);
    fireEvent.click(confirm.getByRole('button', { name: '删除对象' }));
    await act(async () => undefined);
    expect(
      api.calls.persistence
        .at(-1)
        ?.document.entities.some(({ id }) => id === party.id),
    ).toBe(false);
    expect(screen.queryByRole('group', { name: '对象操作' })).toBeNull();
  });

  it('looks up a business boundary from its context menu while another object is selected', async () => {
    const model = createDesktopFixture();
    const boundary = model.entities.find(
      ({ category }) => category === 'context',
    )!;
    const api = readyProject(model);
    const { container } = render(editor);
    await readyCanvas();
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    const agreement = screen.getByRole('button', { name: /^采购协议（/ });
    fireEvent.click(agreement);
    const group = container.querySelector(
      `[data-context-id="${boundary.id}"]`,
    )!;
    fireEvent.contextMenu(group);
    fireEvent.click(
      await screen.findByRole('menuitem', { name: '查看概念词典' }),
    );
    const glossary = within(await findGlossary());
    expect(
      glossary.getByRole('heading', { name: boundary.label }),
    ).toBeVisible();
    fireEvent.click(glossary.getByRole('button', { name: '关闭' }));
    expect(agreement).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('pins a multi-selection while three operators apply in one reversible turn', async () => {
    let document = createDesktopFixture();
    const channel = 'd5906f27-7f99-4680-85a8-e00fd8993c21';
    const contact = '766eca70-8900-4b20-97e2-e8d290a7a982';
    document.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: channel,
        key: 'context.market',
        name: 'Market',
        label: '询价渠道',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'party',
        id: contact,
        contextRef: channel,
        key: 'role.contact',
        name: 'Contact',
        label: '经办角色',
      },
    );
    const { times: channelTimes, ...entry } = {
      contextRef: channel,
      responsibleRoleRef: contact,
      subjectMatter: 'service' as const,
      times: [
        {
          name: 'started_at',
          timeRole: 'start',
          label: '开始',
          meaning: '协商开始',
        },
        {
          name: 'expired_at',
          timeRole: 'deadline',
          label: '截止',
          meaning: '协商结束',
        },
      ] as const,
    };
    const initial = executeOperator(document, {
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ...entry,
            key: 'evidence.quotation',
            name: 'Quotation',
            label: '商品报价',
            stage: 'proposal',
            category: 'evidence',
            kind: 'proposal',
            attributes: {
              upsert: [
                ...channelTimes.map((time) => ({
                  ...time,
                  valueType: 'timestamp' as const,
                  required: true,
                  keyData: true,
                })),
              ],
            },
          },
          {
            ...entry,
            key: 'evidence.enquiry',
            name: 'Inquiry',
            label: '商品询价',
            stage: 'rfp',
            category: 'evidence',
            kind: 'rfp',
            attributes: {
              upsert: [
                ...channelTimes.map((time) => ({
                  ...time,
                  valueType: 'timestamp' as const,
                  required: true,
                  keyData: true,
                })),
              ],
            },
          },
        ],
      },
    });
    document = initial.document;
    const [proposalRef, rfpRef] = initial.createdEntities.map(({ id }) => id);
    const api = readyProject(document);
    const prompt = api.agent.prompt;
    let finish!: () => void;
    const pendingTurn = new Promise<void>((resolve) => {
      finish = resolve;
    });
    api.agent.prompt = async (input) => {
      const result = prompt(input);
      await pendingTurn;
      return result;
    };
    const { container } = render(editor);
    await readyCanvas();
    const viewport = container.querySelector('[data-region="canvas-viewport"]');
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const proposal = screen.getByRole('button', { name: /^商品报价（/ });
    fireEvent.click(proposal);
    fireEvent.click(screen.getByRole('button', { name: /^商品询价（/ }), {
      ctrlKey: true,
    });
    expect(screen.queryByRole('group', { name: '对象操作' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(
      intentBar().getByRole('menuitem', { name: '澄清本轮协商条款' }),
    );
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    const focusChip = within(dock).getByRole('button', {
      name: '已选 2 个对象',
    });
    await waitFor(() =>
      expect(api.calls.prompt[0]?.focus).toEqual({
        kind: 'entities',
        nodeIds: [proposalRef, rfpRef],
        inquiry: 'trace',
      }),
    );
    expect(api.agentMock.canvasContexts.at(-1)?.selection).toMatchObject({
      kind: 'entities',
      primaryId: proposalRef,
      nodeIds: [proposalRef, rfpRef],
    });
    expect(screen.queryByRole('button', { name: '批量删除' })).toBeNull();
    expect(api.calls.persistence).toHaveLength(0);
    const linkProposal = commandPatch(document, {
      operator: 'upsert_relationships',
      input: {
        relationships: [
          {
            kind: 'references',
            sourceRef: proposalRef,
            targetRef: rfpRef,
            label: '回应前序协商',
          },
        ],
      },
    });
    act(() => {
      api.agentMock.commitPatch(linkProposal);
    });
    const linked = api.agentMock.liveModel()!.document;
    const edge = linked.relationships.find(
      ({ sourceRef, targetRef }) =>
        sourceRef === proposalRef && targetRef === rfpRef,
    )!;
    act(() => {
      api.agentMock.commitPatch(
        commandPatch(linked, {
          operator: 'upsert_relationships',
          input: {
            relationships: [{ relationshipId: edge.id, label: '报价承诺' }],
          },
        }),
      );
      api.agentMock.commitPatch(
        commandPatch(api.agentMock.liveModel()!.document, {
          operator: 'upsert_entities',
          input: { entities: [{ ref: proposalRef, label: '已核对报价' }] },
        }),
      );
    });
    await act(async () => undefined);
    const updated = api.agentMock.liveModel()!.document;
    const summaryBar = screen.getByRole('region', { name: '本轮模型修改' });
    const undo = within(summaryBar).getByRole('button', { name: '撤回本轮' });
    expect(undo).toBeDisabled();
    expect(api.calls.persistence).toHaveLength(3);
    expect(api.calls.persistence.at(-1)?.document).toEqual(updated);
    expect(viewport?.querySelector('[data-chain-status]')).toBeNull();
    await act(async () => finish());
    expect(within(summaryBar).getByText('查看变更')).toBeVisible();
    expect(api.calls.persistence).toHaveLength(3);
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    await act(async () => undefined);
    expect(api.agentMock.liveModel()?.document).toEqual(document);
    expect(api.calls.persistence).toHaveLength(4);
    fireEvent.click(proposal);
    fireEvent.click(focusChip);
    expect(api.agentMock.canvasContexts.at(-1)?.selection).toMatchObject({
      kind: 'entities',
      nodeIds: [proposalRef, rfpRef],
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(dock.closest('[data-surface-motion="dock"]')).toHaveAttribute(
      'inert',
    );
    expect(screen.queryByRole('region', { name: '画布 AI 对话' })).toBeNull();
    expect(proposal).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(proposal, { key: 'Escape' });
    expect(proposal).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: '移除对话对象' })).toBeNull();
    expect(dock).toHaveTextContent('当前焦点 · 全局画布');
    expect(dock).toHaveTextContent('已选 2 个对象');
  });

  it('publishes the selected edge and sends the same edge on subsequent inquiry turns', async () => {
    const api = readyProject();
    render(editor);
    await readyCanvas();
    fireEvent.click(
      await screen.findByRole('button', {
        name: '选择关系：交付确认回应交付请求',
      }),
    );
    fireEvent.click(
      intentBar().getByRole('menuitem', { name: '澄清关系约束' }),
    );
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
    const focusChip = within(dock).getByRole('button', {
      name: '交付确认回应交付请求',
    });
    const edgeId = 'relation.confirmation-references-request';
    expect(api.agentMock.canvasContexts.at(-1)?.selection).toEqual({
      kind: 'relationship',
      edgeId,
    });
    const form = within(screen.getByRole('form', { name: 'AI 指令' }));
    fireEvent.change(form.getByRole('textbox', { name: '业务场景' }), {
      target: { value: '再核对终点基数' },
    });
    await waitFor(() =>
      expect(form.getByRole('button', { name: '发送建模请求' })).toBeEnabled(),
    );
    fireEvent.click(form.getByRole('button', { name: '发送建模请求' }));
    await waitFor(() =>
      expect(api.calls.prompt.map((turn) => turn.focus)).toEqual([
        { kind: 'relationship', edgeId, inquiry: 'trace' },
        {
          kind: 'relationship',
          edgeId,
          inquiry: 'trace',
          guidedModeling: 'discuss',
        },
      ]),
    );
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    fireEvent.click(focusChip);
    expect(api.agentMock.canvasContexts.at(-1)?.selection).toEqual({
      kind: 'relationship',
      edgeId,
    });
    expect(api.calls.persistence).toHaveLength(0);
  });
});
