import { chooseOption } from '@evidence-poc/desktop-testing/select';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createModelSession } from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { ScenarioStudioModal } from './ScenarioStudioModal';

const setup = (model = createDesktopFixture()) => {
  model.stories.push({
    type: 'story',
    id: 'purchase',
    title: '正常购买',
    kind: 'primary',
    steps: [
      {
        id: 'sign',
        sequence: 1,
        actorRef: 'role.buyer',
        activity: '签署',
        workObjectRef: 'evidence.contract',
        asOf: '2026-01-01T00:00:00Z',
        basedOn: [],
        values: { signed_at: '2026-01-01T00:00:00Z' },
      },
    ],
  });
  const session = createModelSession({ document: model });
  const onPlay = vi.fn();
  const onClose = vi.fn();
  return { session, onPlay, onClose };
};

describe('ScenarioStudioModal', () => {
  it('keeps rejection scenarios available for acceptance without offering business playback', () => {
    const props = setup();
    render(<ScenarioStudioModal {...props} />);
    chooseOption(screen.getByLabelText('场景类型'), /负向拒绝/);
    expect(props.session.getDocument().stories[0]?.kind).toBe('negative');
    expect(screen.getByRole('button', { name: '放映当前场景' })).toBeDisabled();
  });
  it('creates an empty scenario and adds a dated business operation to the session', () => {
    const session = createModelSession({ document: createDesktopFixture() });
    render(
      <ScenarioStudioModal
        session={session}
        onPlay={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText('新场景名称'), {
      target: { value: '正常签约案例' },
    });
    fireEvent.click(screen.getByRole('button', { name: '创建空白场景' }));
    chooseOption(screen.getByLabelText('添加业务操作'), /采购协议/);
    fireEvent.click(screen.getByRole('button', { name: '添加步骤' }));
    fireEvent.change(screen.getByLabelText('业务时刻'), {
      target: { value: '2026-01-01T00:00:00Z' },
    });
    fireEvent.change(screen.getByLabelText('签署时间'), {
      target: { value: '2026-01-01T00:00:00Z' },
    });
    expect(
      session.getDocument().stories.find((s) => s.title === '正常签约案例')!
        .steps[0],
    ).toMatchObject({
      values: { signed_at: '2026-01-01T00:00:00Z' },
    });
  });
  it('offers and adds creatable Domain participants alongside evidence', () => {
    const model = createDesktopFixture();
    for (const [id, label, kind, lifecycle] of [
      ['party.vendor', '目录供应商', 'party', 'creatable'],
      ['thing.product', '目录商品', 'thing', 'creatable'],
      ['thing.readonly', '只读商品', 'thing', 'readonly'],
    ] as const)
      model.entities.push({
        type: 'entity',
        id,
        name: id,
        label,
        category: 'participant',
        kind,
        lifecycle,
        contextRef: 'context.catalog',
      });
    const props = setup(model);
    render(<ScenarioStudioModal {...props} />);

    const trigger = screen.getByRole('combobox', { name: '添加业务操作' });
    expect(trigger).toHaveTextContent('选择业务对象');
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const options = within(screen.getByRole('listbox'));
    expect(options.getByRole('option', { name: '采购协议' })).toBeVisible();
    expect(options.getByRole('option', { name: '目录供应商' })).toBeVisible();
    expect(options.queryByRole('option', { name: '只读商品' })).toBeNull();
    expect(options.queryByRole('option', { name: '库存' })).toBeNull();
    fireEvent.click(options.getByRole('option', { name: '目录商品' }));
    fireEvent.click(screen.getByRole('button', { name: '添加步骤' }));
    fireEvent.change(screen.getByLabelText('业务时刻'), {
      target: { value: '2026-01-01T01:00:00Z' },
    });
    expect(props.session.getDocument().stories[0].steps[1]).toMatchObject({
      workObjectRef: 'thing.product',
    });
  });
  it('clones and edits story steps immediately for the story player', () => {
    const props = setup();
    render(<ScenarioStudioModal {...props} />);
    fireEvent.change(screen.getByLabelText('新场景名称'), {
      target: { value: '合同变更案例' },
    });
    fireEvent.click(screen.getByRole('button', { name: '复制当前场景' }));
    fireEvent.change(screen.getByLabelText('签署时间'), {
      target: { value: '2026-01-02T00:00:00Z' },
    });
    fireEvent.change(screen.getByLabelText('业务时刻'), {
      target: { value: '2026-01-02T00:00:00Z' },
    });
    const cases = props.session
      .getDocument()
      .stories.find((s) => s.title === '合同变更案例')!.steps;
    expect(cases[0].values.signed_at).toBe('2026-01-02T00:00:00Z');
    expect(
      props.session.getDocument().stories.find((s) => s.title === '正常购买')!
        .steps[0].values.signed_at,
    ).toBe('2026-01-01T00:00:00Z');
    fireEvent.click(screen.getByRole('button', { name: '放映当前场景' }));
    expect(props.onPlay).toHaveBeenCalledWith('story-1');
    act(() => {
      expect(props.session.undo()).toBe(true);
    });
    expect(screen.getByLabelText('业务时刻')).toHaveValue(
      '2026-01-01T00:00:00Z',
    );
  });
  it('drops invalid buffer input on a newer revision and never fabricates scenarios', () => {
    const props = setup();
    const view = render(<ScenarioStudioModal {...props} />);
    fireEvent.change(screen.getByLabelText('业务时刻'), {
      target: { value: 'invalid' },
    });
    act(() =>
      props.session.dispatch({
        operator: 'rename_entity',
        input: {
          entityId: 'evidence.contract',
          field: 'label',
          value: '新修订',
        },
      }),
    );
    expect(screen.getByLabelText('业务时刻')).toHaveValue(
      '2026-01-01T00:00:00Z',
    );
    view.unmount();
    render(
      <ScenarioStudioModal
        {...props}
        session={createModelSession({ document: createDesktopFixture() })}
      />,
    );
    expect(screen.getByText(/没有自动生成的业务事实/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '放映当前场景' })).toBeDisabled();
  });
  it('keeps incomplete clocks in the form and refuses serialization until fixed', () => {
    const props = setup();
    render(<ScenarioStudioModal {...props} />);
    fireEvent.change(screen.getByLabelText('业务时刻'), {
      target: { value: 'tomorrow' },
    });
    expect(screen.getByRole('button', { name: '放映当前场景' })).toBeDisabled();
    expect(screen.getByLabelText('业务时刻')).toHaveValue('tomorrow');
    expect(
      props.session.getDocument().stories.find((s) => s.title === '正常购买')!
        .steps[0]?.asOf,
    ).toBe('2026-01-01T00:00:00Z');
    fireEvent.click(screen.getByRole('button', { name: '关闭场景工作台' }));
    expect(props.onClose).toHaveBeenCalledOnce();
    fireEvent.change(screen.getByLabelText('业务时刻'), {
      target: { value: '2026-01-03T00:00:00Z' },
    });
    expect(
      screen.getByRole('button', { name: '放映当前场景' }),
    ).not.toBeDisabled();
    expect(
      props.session.getDocument().stories.find((s) => s.title === '正常购买')!
        .steps[0]?.asOf,
    ).toBe('2026-01-03T00:00:00Z');
  });
});
