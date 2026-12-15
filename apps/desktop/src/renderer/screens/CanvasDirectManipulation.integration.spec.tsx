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
import { chooseOption } from '@evidence/desktop-testing/select';
import { executeOperator } from '@evidence/model-session';
import {
  commandPatch,
  readyCanvas,
  readyProject,
} from '../../../tests/editorScreenFixture';
import { EditorScreen } from './EditorScreen';

const editor = <EditorScreen rootPath="/models/procurement" />;
const intentBar = () => {
  fireEvent.keyDown(window, { key: 'l', metaKey: true });
  return within(screen.getByRole('region', { name: 'AI 指令' }));
};
const details = () => {
  const rail = document.querySelector<HTMLElement>(
    '[data-region="right-inspector"]',
  );
  if (!rail) throw new Error('Inspector is missing from the editor');
  return within(rail);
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
    const alert = within(
      details().getByRole('region', { name: '未隔离跨合同直连' }),
    );
    fireEvent.click(alert.getByRole('button', { name: 'AI 角色化并反转依赖' }));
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
      within(review).getByText('技术变更明细').closest('details'),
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

  it('inspects an endpoint without offering manual object deletion or role rebinding', async () => {
    const doc = createDesktopFixture();
    const edge = doc.relationships.find((edge) => edge.kind === 'references');
    if (!edge)
      throw new Error('Expected a reference in the procurement fixture');
    edge.notes = '核对交付回执后办理验收。';
    const api = readyProject(doc);
    const { container } = render(editor);
    await readyCanvas();
    const hit = container.querySelector(`[data-edge-hit="${edge.id}"]`);
    if (!hit) throw new Error('Reference is missing from the canvas');
    fireEvent.click(hit);
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    const relation = screen.getByRole('region', { name: '关系详情' });
    expect(relation).toHaveTextContent(edge.notes);
    expect(relation).toHaveTextContent(edge.id);
    expect(relation).toHaveTextContent('正常履约 (primary)');
    fireEvent.click(
      within(relation).getByRole('button', { name: '交付确认（商品采购）' }),
    );
    const inspector = within(screen.getByRole('region', { name: '交付确认' }));
    expect(inspector.getByRole('textbox', { name: '业务名称' })).toHaveValue(
      '交付确认',
    );
    expect(inspector.queryByRole('button', { name: '更多操作' })).toBeNull();
    const node = screen.getByRole('button', { name: '交付确认（履约确认）' });
    for (const key of ['Delete', 'Backspace']) fireEvent.keyDown(node, { key });
    expect(node).toHaveAttribute('aria-pressed', 'true');
    expect(api.calls.persistence).toHaveLength(0);
    fireEvent.contextMenu(node);
    const menu = within(
      await screen.findByRole('menu', { name: '交付确认的操作' }),
    );
    expect(menu.getAllByRole('menuitem')).toEqual([
      menu.getByRole('menuitem', { name: '查看对象详情' }),
    ]);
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
    const inspector = within(screen.getByRole('region', { name: '关系详情' }));
    const label = inspector.getByRole('textbox', { name: '关系名称' });
    act(() => label.focus());
    fireEvent.keyDown(label, { key: 'Delete' });
    fireEvent.change(label, { target: { value: '交付验收依据' } });
    fireEvent.keyDown(label, { key: 'Enter' });
    expect(saved()?.label).toBe('交付验收依据');
    chooseOption(inspector.getByLabelText('起点基数'), '1..1');
    chooseOption(inspector.getByLabelText('起点基数'), '1..N');
    expect(inspector.getByLabelText('起点基数')).toHaveTextContent('1..N');
    chooseOption(inspector.getByLabelText('终点基数'), '0..1');
    expect(saved()).toMatchObject({
      sourceCardinality: { min: 1, max: 'many' },
      targetCardinality: { min: 0, max: 1 },
    });
    expect(inspector.getByLabelText('终点基数')).toHaveTextContent('0..1');
    expect(api.calls.persistence).toHaveLength(4);
    fireEvent.keyDown(inspector.getByRole('button', { name: '更多操作' }), {
      key: 'ArrowDown',
    });
    fireEvent.click(screen.getByRole('menuitem', { name: '删除关系' }));
    expect(saved()).toBeUndefined();
    expect(edge()).toBeNull();
    expect(screen.queryByRole('region', { name: '关系详情' })).toBeNull();
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(saved()?.label).toBe('交付验收依据');
    expect(hit()).toHaveAttribute('points', route);
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    expect(edge()).toBeNull();
    expect(api.calls.persistence).toHaveLength(7);
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    fireEvent.click(hit());
    fireEvent.keyDown(hit(), { key: 'Delete' });
    expect(edge()).toBeNull();
    expect(api.calls.persistence).toHaveLength(9);
  });

  it('edits names and field sources in the inspector and shows the assigned role read-only', async () => {
    const fixture = createDesktopFixture();
    const request = fixture.entities.find(
      (e) => e.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    request.attributes!.push({
      name: 'due_at',
      label: '应交时间',
      meaning: '本次要求交付的时间',
      valueType: 'timestamp',
      required: false,
      keyData: true,
    });
    const derivedModel = executeOperator(fixture, {
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: request.id,
            keyDataSources: [
              {
                attribute: 'due_at',
                decision: { kind: 'expression', expression: 'self.expired_at' },
              },
            ],
          },
        ],
      },
    }).document;
    const api = readyProject(derivedModel);
    render(editor);
    await readyCanvas();
    const canvas = within(screen.getByLabelText('履约模型画布'));
    const requestNode = () =>
      canvas.getByRole('button', { name: '交付请求（履约请求）' });
    fireEvent.click(requestNode());
    const lens = screen.getByRole('radio', { name: '工程视角' });
    fireEvent.click(lens);
    expect(screen.getByRole('button', { name: '工程检查' })).toBeVisible();
    const badge = within(requestNode()).getByLabelText('责任角色：供应方');
    expect(badge).toHaveTextContent('供应方');
    expect(badge).not.toHaveAttribute('tabindex');
    expect(canvas.queryByRole('button', { name: /切换责任角色/ })).toBeNull();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    const name = details().getByRole('textbox', { name: '业务名称' });
    fireEvent.change(name, { target: { value: '设备交付请求' } });
    fireEvent.blur(name);
    const saved = () => api.calls.persistence.at(-1)!.document;
    const savedRequest = () =>
      saved().entities.find((e) => e.id === request.id)!;
    expect(savedRequest()).toMatchObject({
      label: '设备交付请求',
      name: request.name,
      key: request.key,
    });
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(savedRequest().label).toBe(request.label);
    expect(name).toHaveValue(request.label);
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    expect(savedRequest().label).toBe('设备交付请求');
    expect(name).toHaveValue('设备交付请求');
    expect(details().queryByRole('combobox', { name: /经办角色/ })).toBeNull();
    fireEvent.click(details().getByRole('button', { name: 'due_at 字段详情' }));
    const derived = saved();
    const id = savedRequest().attributes!.find(
      (a) => a.name === 'due_at',
    )!.derivedByRuleRef;
    const writes = api.calls.persistence.length;
    fireEvent.click(details().getByRole('button', { name: 'AI 编辑派生公式' }));
    await waitFor(() =>
      expect(api.calls.prompt[0]).toMatchObject({
        focus: { kind: 'entities', nodeIds: [request.id], inquiry: 'trace' },
        text: expect.stringMatching(/due_at.*self\.expired_at/),
      }),
    );
    expect(api.calls.persistence).toHaveLength(writes);
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    fireEvent.click(details().getByRole('button', { name: 'due_at 字段详情' }));
    const lock = await details().findByRole('button', { name: '设为入参' });
    await waitFor(() => expect(lock).toBeEnabled());
    fireEvent.click(lock);
    expect(
      savedRequest().attributes!.find((a) => a.name === 'due_at'),
    ).toMatchObject({ source: { kind: 'fact' } });
    expect(saved().rules.some((r) => r.id === id)).toBe(false);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(saved()).toEqual(derived);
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
    fireEvent.click(screen.getByRole('button', { name: '工程检查' }));
    expect(screen.getByRole('region', { name: '已选 2 个对象' })).toBeVisible();
    expect(
      screen.queryByRole('region', { name: '链式联调' }),
    ).not.toBeInTheDocument();
    const summary = within(details().getByRole('region', { name: '多选摘要' }));
    expect(
      summary.getAllByRole('listitem').map((li) => li.textContent),
    ).toEqual(['商品报价', '商品询价']);
    expect(summary.queryByRole('button')).toBeNull();
    fireEvent.click(
      intentBar().getByRole('button', { name: '澄清本轮协商条款' }),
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
    expect(intentBar().queryByRole('button', { name: '批量删除' })).toBeNull();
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
    const updated = api.agentMock.liveModel()!.document;
    const summaryBar = screen.getByRole('region', { name: '本轮模型修改' });
    const undo = within(summaryBar).getByRole('button', { name: '撤回本轮' });
    expect(undo).toBeDisabled();
    expect(api.calls.persistence).toHaveLength(3);
    expect(api.calls.persistence.at(-1)?.document).toEqual(updated);
    expect(viewport?.querySelector('[data-chain-status]')).toBeNull();
    await act(async () => finish());
    expect(within(summaryBar).getByText('技术变更明细')).toBeVisible();
    expect(api.calls.persistence).toHaveLength(3);
    expect(undo).toBeEnabled();
    fireEvent.click(undo);
    expect(api.agentMock.liveModel()?.document).toEqual(document);
    expect(api.calls.persistence).toHaveLength(4);
    fireEvent.click(proposal);
    fireEvent.click(focusChip);
    expect(api.agentMock.canvasContexts.at(-1)?.selection).toMatchObject({
      kind: 'entities',
      nodeIds: [proposalRef, rfpRef],
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(dock).not.toBeVisible();
    expect(proposal).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(proposal, { key: 'Escape' });
    expect(
      screen.getByRole('region', { name: 'AI 指令' }),
    ).not.toHaveTextContent('已选 2 个对象');
  });

  it('publishes the selected edge and sends the same edge on subsequent inquiry turns', async () => {
    const api = readyProject();
    render(editor);
    await readyCanvas();
    fireEvent.click(
      screen.getByRole('button', { name: '选择关系：交付确认回应交付请求' }),
    );
    fireEvent.click(intentBar().getByRole('button', { name: '澄清关系约束' }));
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
      expect(form.getByRole('button', { name: '发送' })).toBeEnabled(),
    );
    fireEvent.click(form.getByRole('button', { name: '发送' }));
    await waitFor(() =>
      expect(api.calls.prompt.map((turn) => turn.focus)).toEqual(
        Array(2).fill({ kind: 'relationship', edgeId, inquiry: 'trace' }),
      ),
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
