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
} from '@evidence-poc/desktop-testing';
import { chooseOption } from '@evidence-poc/desktop-testing/select';
import { executeOperator } from '@evidence-poc/evidence-model-core';
import { readyCanvas, readyProject } from '../../../tests/editorScreenFixture';
import { EditorScreen } from './EditorScreen';

const editor = <EditorScreen rootPath="/models/procurement" />;
const intentBar = () =>
  within(screen.getByRole('region', { name: '选区意图' }));
const details = () => {
  const rail = document.querySelector<HTMLElement>(
    '[data-region="right-inspector"]',
  );
  if (!rail) throw new Error('Inspector is missing from the editor');
  return within(rail);
};

describe('direct manipulation in the desktop editor', () => {
  it('locates folded warnings and reviews AI roleification before updating the dependency', async () => {
    const document = createDesktopArchitectureFixture();
    const api = readyProject(document);
    const { container } = render(editor);
    await readyCanvas();
    const frame = () =>
      container.querySelector('[data-context-id="context.carrier"]');
    fireEvent.click(
      screen.getByRole('button', { name: '收起为合约角色：承运合同' }),
    );
    expect(frame()).toBeNull();
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: '工程图例' }));
    const next = screen.getByRole('button', {
      name: '未隔离直连 2，定位下一条',
    });
    for (const id of ['relation.carrier-1', 'relation.carrier-2']) {
      fireEvent.click(next);
      expect(frame()).toBeInTheDocument();
      expect(container.querySelector(`[data-edge-id="${id}"]`)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
    fireEvent.keyDown(screen.getByRole('dialog', { name: '工程图例' }), {
      key: 'Escape',
    });
    expect(api.calls.persistence).toHaveLength(0);
    const alert = within(
      details().getByRole('region', { name: '未隔离跨合同直连' }),
    );
    fireEvent.click(alert.getByRole('button', { name: 'AI 角色化并反转依赖' }));
    const dock = await screen.findByRole('region', { name: '画布 AI 对话' });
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
    expect(
      within(dock).queryByRole('region', { name: 'AI 修改复核' }),
    ).toBeNull();
    const proposal = executeOperator(
      document,
      {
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
      },
      { source: 'agent' },
    );
    act(() => {
      api.agentMock.commitPatch({
        operator: proposal.operator,
        rationale: proposal.rationale,
        patches: [
          { op: 'test', path: '', value: document },
          ...proposal.patches,
        ],
      });
    });
    const review = await within(dock).findByRole('region', {
      name: 'AI 修改复核',
    });
    expect(api.calls.persistence).toHaveLength(0);
    expect(review).toHaveTextContent('roleify_and_invert_dependency');
    fireEvent.keyDown(review, { key: 'D', shiftKey: true });
    expect(review).not.toHaveTextContent(
      /roleify_and_invert_dependency|evidence\.carrier/,
    );
    expect(review).toHaveTextContent('承运回执 2');
    fireEvent.keyDown(review, { key: 'D', shiftKey: true });
    fireEvent.keyDown(review, { key: 'Enter', metaKey: true });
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
    fireEvent.click(screen.getByRole('button', { name: '工程图例' }));
    expect(
      screen.getByRole('button', { name: '未隔离直连 1，定位下一条' }),
    ).toBeVisible();
    expect(
      container.querySelector('[data-evolution-socket]'),
    ).toHaveTextContent('能力插槽');
  });

  it('navigates a business relationship by its labeled endpoint and deletes the selected object from the header', async () => {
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
    const relation = screen.getByRole('region', { name: '业务关系' });
    expect(relation).toHaveTextContent(edge.notes);
    expect(relation).not.toHaveTextContent(/references|primary|evidence\./);
    fireEvent.click(
      within(relation).getByRole('button', { name: '交付确认（商品采购）' }),
    );
    const inspector = within(screen.getByRole('region', { name: '对象详情' }));
    expect(inspector.getByRole('textbox', { name: '业务名称' })).toHaveValue(
      '交付确认',
    );
    expect(inspector.queryByRole('button', { name: '删除对象' })).toBeNull();
    fireEvent.keyDown(inspector.getByRole('button', { name: '更多操作' }), {
      key: 'ArrowDown',
    });
    fireEvent.click(screen.getByRole('menuitem', { name: '删除对象' }));
    expect(
      api.calls.persistence.at(-1)?.document.entities.map((e) => e.id),
    ).not.toContain(edge.sourceRef);
    expect(screen.getByRole('region', { name: '业务全景' })).toBeVisible();
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(
      container.querySelector(`[data-node-id="${edge.sourceRef}"]`),
    ).toBeInTheDocument();
  });

  it('routes edge labels, cardinality and deletion through the same undo stack and restores the route', async () => {
    const document = createDesktopFixture();
    const modelEdge = document.relationships.find(
      (edge) => edge.kind === 'references',
    )!;
    const api = readyProject(document);
    const { container } = render(editor);
    await readyCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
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
    const inspector = within(screen.getByRole('region', { name: '关系规格' }));
    const label = inspector.getByRole('textbox', { name: '关系名称' });
    act(() => label.focus());
    fireEvent.keyDown(label, { key: 'Delete' });
    fireEvent.change(label, { target: { value: '交付验收依据' } });
    fireEvent.keyDown(label, { key: 'Enter' });
    expect(saved()?.label).toBe('交付验收依据');
    fireEvent.click(
      screen.getByRole('button', { name: '切换起点基数：+ 基数' }),
    );
    fireEvent.click(screen.getByRole('button', { name: '切换起点基数：1..1' }));
    expect(inspector.getByLabelText('起点基数')).toHaveTextContent('1..N');
    chooseOption(inspector.getByLabelText('终点基数'), '0..1');
    expect(saved()).toMatchObject({
      sourceCardinality: { min: 1, max: 'many' },
      targetCardinality: { min: 0, max: 1 },
    });
    expect(
      screen.getByRole('button', { name: '切换终点基数：0..1' }),
    ).toBeVisible();
    expect(api.calls.persistence).toHaveLength(4);
    fireEvent.keyDown(inspector.getByRole('button', { name: '更多操作' }), {
      key: 'ArrowDown',
    });
    fireEvent.click(screen.getByRole('menuitem', { name: '删除关系' }));
    expect(saved()).toBeUndefined();
    expect(edge()).toBeNull();
    expect(screen.queryByRole('region', { name: '关系规格' })).toBeNull();
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(saved()?.label).toBe('交付验收依据');
    expect(hit()).toHaveAttribute('points', route);
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    expect(edge()).toBeNull();
    expect(api.calls.persistence).toHaveLength(7);
  });

  it('commits names and request-field provenance from the inspector and shares the guarded responsibility badge', async () => {
    const fixture = createDesktopFixture();
    const request = fixture.entities.find(
      (e) => e.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    request.attributes!.push({
      name: 'due_at',
      label: '应交时间',
      meaning: '本次要求交付的时间',
      valueType: 'timestamp',
      keyData: true,
    });
    const derivedModel = executeOperator(
      fixture,
      {
        operator: 'bind_key_data_source',
        input: {
          evidenceRef: request.id,
          attribute: 'due_at',
          decision: { kind: 'expression', expression: 'self.expired_at' },
        },
      },
      { source: 'agent' },
    ).document;
    const api = readyProject(derivedModel);
    render(editor);
    await readyCanvas();
    fireEvent.click(
      screen.getByRole('button', { name: '交付请求（履约请求）' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dev Mode' }));
    const name = details().getByRole('textbox', { name: '英文业务名' });
    fireEvent.change(name, { target: { value: 'Revised Delivery Request' } });
    fireEvent.blur(name);
    const saved = () => api.calls.persistence.at(-1)!.document;
    const savedRequest = () =>
      saved().entities.find((e) => e.id === request.id)!;
    expect(savedRequest().name).toBe('Revised Delivery Request');
    fireEvent.mouseDown(details().getByRole('tab', { name: '关系与接口' }), {
      button: 0,
    });
    const role = details().getByRole('combobox', { name: '签署/经办角色' });
    chooseOption(role, '采购方');
    expect(role).toHaveTextContent('供应方');
    expect(api.calls.persistence).toHaveLength(1);
    const badge = within(screen.getByLabelText('履约模型画布')).getByRole(
      'button',
      {
        name: '切换责任角色：交付请求',
      },
    );
    fireEvent.keyDown(badge, { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: '未绑定' }));
    expect(role).toHaveTextContent('未绑定');
    expect(badge).toHaveTextContent('+ 责任角色');
    chooseOption(role, '供应方');
    expect(badge).toHaveTextContent('供应方');
    fireEvent.mouseDown(details().getByRole('tab', { name: '契约与字段' }), {
      button: 0,
    });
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
    const lock = await details().findByRole('button', { name: '设为入参' });
    await waitFor(() => expect(lock).toBeEnabled());
    fireEvent.click(lock);
    expect(
      savedRequest().attributes!.find((a) => a.name === 'due_at'),
    ).toMatchObject({ source: { kind: 'request-input' } });
    expect(saved().rules.some((r) => r.id === id)).toBe(false);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(saved()).toEqual(derived);
  });

  it.each(['保留修改', '撤销修改'])(
    'pins a multi-selection and reviews all three operator steps before %s',
    async (decision) => {
      let document = createDesktopFixture();
      const initial = executeOperator(
        document,
        {
          operator: 'batch_add_evidence_stubs',
          input: {
            evidences: [
              {
                key: 'evidence.quotation',
                name: 'Quotation',
                label: '商品报价',
                stage: 'proposal',
              },
              {
                key: 'evidence.enquiry',
                name: 'Inquiry',
                label: '商品询价',
                stage: 'rfp',
              },
            ],
          },
        },
        { source: 'agent' },
      );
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
      const viewport = container.querySelector(
        '[data-region="canvas-viewport"]',
      );
      fireEvent.keyDown(window, { key: 'D', shiftKey: true });
      expect(viewport).toHaveAttribute('data-dev-overlay', 'true');
      const proposal = screen.getByRole('button', { name: /^商品报价（/ });
      fireEvent.click(proposal);
      fireEvent.click(screen.getByRole('button', { name: /^商品询价（/ }), {
        ctrlKey: true,
      });
      expect(
        screen.getByRole('region', { name: '已选 2 个对象' }),
      ).toHaveTextContent('Dev Mode');
      const summary = within(
        details().getByRole('region', { name: '多选摘要' }),
      );
      expect(
        summary.getAllByRole('listitem').map((li) => li.textContent),
      ).toEqual(['商品报价', '商品询价']);
      expect(summary.queryByRole('button')).toBeNull();
      fireEvent.click(
        intentBar().getByRole('button', { name: '澄清报价响应条款' }),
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
      expect(api.agentMock.canvasContexts.at(-1)?.context).toMatchObject({
        selection: {
          kind: 'entities',
          primaryId: proposalRef,
          nodeIds: [proposalRef, rfpRef],
        },
        selectedEntities: [{ nodeId: proposalRef }, { nodeId: rfpRef }],
      });
      const remove = () =>
        intentBar().getByRole('button', { name: '批量删除' });
      expect(remove()).toBeDisabled();
      fireEvent.keyDown(proposal, { key: 'Delete' });
      expect(api.calls.persistence).toHaveLength(0);
      const executed = executeOperator(
        document,
        {
          operator: 'link_proposal_to_rfp',
          input: { proposalRef, rfpRef },
        },
        { source: 'agent' },
      );
      const edge = executed.document.relationships.find(
        ({ sourceRef, targetRef }) =>
          sourceRef === proposalRef && targetRef === rfpRef,
      )!;
      const renameEdge = executeOperator(
        executed.document,
        {
          operator: 'rename_relationship',
          input: { relationshipId: edge.id, label: '报价承诺' },
        },
        { source: 'agent' },
      );
      const renameProposal = executeOperator(
        renameEdge.document,
        {
          operator: 'rename_entity',
          input: { entityId: proposalRef, field: 'label', value: '已核对报价' },
        },
        { source: 'agent' },
      );
      act(() => {
        for (const [base, step] of [
          [document, executed],
          [executed.document, renameEdge],
          [renameEdge.document, renameProposal],
        ] as const) {
          api.agentMock.commitPatch({
            operator: step.operator,
            rationale: step.rationale,
            patches: [{ op: 'test', path: '', value: base }, ...step.patches],
          });
        }
      });
      expect(screen.getByText('共 3 步算子变更')).toBeVisible();
      expect(
        container.querySelector(`[data-overlay-edge-id="${edge.id}"]`),
      ).toHaveAttribute('data-overlay-change', 'added');
      for (const id of [proposalRef, rfpRef])
        expect(
          container.querySelector(`[data-overlay-node-id="${id}"]`),
        ).toHaveAttribute('data-overlay-change', 'modified');
      expect(viewport).toHaveAttribute('data-dev-overlay', 'false');
      expect(viewport).toHaveAttribute('data-architecture-suspended', 'true');
      const settle = screen.getByRole('button', { name: decision });
      expect(settle).toBeDisabled();
      await act(async () => {
        finish();
      });
      await waitFor(() => expect(settle).toBeEnabled());
      expect(
        intentBar().getByRole('textbox', { name: '业务场景' }),
      ).toHaveAttribute('readonly');
      expect(remove()).toBeDisabled();
      fireEvent.keyDown(proposal, { key: 'Delete' });
      fireEvent.keyDown(window, { key: 'z', metaKey: true });
      expect(api.calls.persistence).toHaveLength(0);
      focusChip.focus();
      fireEvent.keyDown(focusChip, {
        key: decision === '保留修改' ? 'Enter' : 'Backspace',
        metaKey: true,
      });
      expect(remove()).toBeEnabled();
      expect(viewport).toHaveAttribute('data-dev-overlay', 'true');
      expect(viewport).not.toHaveAttribute('data-architecture-suspended');
      expect(container.querySelector('[data-overlay-node-id]')).toBeNull();
      if (decision === '撤销修改') {
        expect(api.agentMock.liveModel()?.document).toEqual(document);
        expect(
          screen.queryByRole('button', { name: /^已核对报价（/ }),
        ).toBeNull();
        expect(api.calls.persistence).toHaveLength(0);
      } else {
        expect(api.calls.persistence).toHaveLength(1);
        expect(api.calls.persistence[0]?.document).toEqual(
          renameProposal.document,
        );
      }
      fireEvent.click(proposal);
      fireEvent.click(focusChip);
      expect(
        api.agentMock.canvasContexts.at(-1)?.context.selection,
      ).toMatchObject({
        kind: 'entities',
        nodeIds: [proposalRef, rfpRef],
      });
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(dock).not.toBeVisible();
      expect(proposal).toHaveAttribute('aria-pressed', 'true');
      fireEvent.keyDown(proposal, { key: 'Escape' });
      expect(screen.queryByRole('region', { name: '选区意图' })).toBeNull();
    },
  );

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
    expect(api.agentMock.canvasContexts.at(-1)?.context).toMatchObject({
      selection: { kind: 'relationship', edgeId },
      selectedEntities: [],
      selectedRelationship: {
        edgeId,
        sourceRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        targetRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      },
    });
    const form = within(screen.getByRole('form', { name: '画布意图' }));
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
    expect(api.agentMock.canvasContexts.at(-1)?.context.selection).toEqual({
      kind: 'relationship',
      edgeId,
    });
    expect(api.calls.persistence).toHaveLength(0);
  });
});
