import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createDomainGraph } from '@evidence/model-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConceptGlossaryDialog, type TermRef } from './index';

const contractId = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
const buyerOrgId = 'bab41fd4-d764-53a0-a8a0-5c0daca7879c';
const contract: TermRef = { kind: 'object', entityId: contractId };
const signedAt: TermRef = {
  kind: 'field',
  entityId: contractId,
  attribute: 'signed_at',
};

function props(workspaceId: string) {
  return {
    open: true,
    graph: createDomainGraph(createDesktopFixture()),
    diagnostics: null,
    projectName: '采购',
    workspaceId,
    requestId: 1,
    revision: 1,
    routes: [],
    onClose: vi.fn(),
    onCloseAutoFocus: vi.fn(),
    onRevealOnGraph: vi.fn(),
  };
}

function choose(label: string, option: string | RegExp) {
  fireEvent.keyDown(screen.getByRole('combobox', { name: label }), {
    key: 'ArrowDown',
  });
  fireEvent.click(screen.getByRole('option', { name: option }));
}

function switchView(view: '词典' | '列表') {
  fireEvent.click(screen.getByRole('radio', { name: view }));
}

function readerHeading(name: string) {
  return screen.getByRole('heading', { level: 2, name });
}

function search(name: '词典' | '列表') {
  return screen.getByRole('searchbox', { name: `搜索${name}` });
}

describe('业务概念词典', () => {
  afterEach(() => vi.restoreAllMocks());
  it('opens with a named dialog and search focus, and ignores Enter while composing', () => {
    const active = props('glossary-search');
    render(<ConceptGlossaryDialog {...active} />);
    const dialog = screen.getByRole('dialog', { name: '业务概念词典' });
    expect(dialog).toHaveAttribute('data-workbench-glossary');
    expect(search('词典')).toHaveFocus();
    expect(within(dialog).getByRole('button', { name: '关闭' })).toBeVisible();
    expect(
      screen.queryByRole('heading', { level: 2, name: '采购协议' }),
    ).toBeNull();

    const input = search('词典');
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'signed_at' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveFocus();
    expect(within(dialog).getByRole('status')).toHaveTextContent('2 个词条');
    expect(
      screen.queryByRole('heading', { level: 2, name: '签署时间' }),
    ).toBeNull();

    fireEvent.compositionEnd(input);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(readerHeading('签署时间')).toHaveFocus();
    expect(active.onClose).not.toHaveBeenCalled();
  });

  it('keeps a selected comparison and independent searches across views and the same request', async () => {
    const active = {
      ...props('glossary-compare'),
      target: { kind: 'object', entityId: buyerOrgId } as const,
      onAsk: vi.fn(),
    };
    const view = render(<ConceptGlossaryDialog {...active} />);
    expect(readerHeading('采购方企业')).toHaveFocus();
    fireEvent.change(search('词典'), { target: { value: 'buyer' } });
    expect(readerHeading('采购方企业')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '辨析概念' }));
    choose('对比概念', /^采购方 ·/);
    expect(
      screen.getByRole('columnheader', { name: /左侧 · 采购方企业/ }),
    ).toBeVisible();
    expect(
      screen.getByRole('columnheader', { name: /右侧 · 采购方 ·/ }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '工程信息' }));
    switchView('列表');
    expect(search('列表')).toHaveValue('');
    fireEvent.change(search('列表'), { target: { value: 'nothing-matches' } });
    expect(screen.getByRole('button', { name: '导出 CSV' })).toBeDisabled();
    switchView('词典');
    expect(search('词典')).toHaveValue('buyer');
    expect(readerHeading('概念辨析')).toBeVisible();

    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        requestId={active.requestId + 1}
        target={undefined}
      />,
    );
    expect(search('词典')).toHaveValue('');
    view.rerender(<ConceptGlossaryDialog {...active} />);
    await waitFor(() => expect(readerHeading('概念辨析')).toHaveFocus());
    expect(screen.getByRole('button', { name: '工程信息' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(readerHeading('概念辨析')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '请 AI 辨析' }));
    expect(active.onAsk).toHaveBeenCalledWith(
      expect.objectContaining({
        terms: [
          { kind: 'object', entityId: buyerOrgId },
          { kind: 'object', entityId: '60db6e9d-fb72-5844-a565-ecfdfeabe61b' },
        ],
      }),
    );
    switchView('列表');
    expect(search('列表')).toHaveValue('nothing-matches');
    fireEvent.click(screen.getByRole('button', { name: '清空筛选' }));
    expect(search('列表')).toHaveValue('');
    expect(screen.getByRole('button', { name: '导出 CSV' })).toBeEnabled();
    view.unmount();
    render(<ConceptGlossaryDialog {...active} />);
    expect(readerHeading('采购方企业')).toBeVisible();
    expect(search('词典')).toHaveValue('');
  });

  it('returns to the same filtered row after graph handoff, including its horizontal offset', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(220);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(220);
    const active = props('glossary-row');
    const view = render(<ConceptGlossaryDialog {...active} />);
    switchView('列表');
    fireEvent.change(search('列表'), { target: { value: '采购协议' } });
    const region = screen.getByRole('region', { name: '业务对象列表' });
    region.scrollLeft = 80;
    fireEvent.scroll(region);
    fireEvent.click(within(region).getByRole('button', { name: /在画布定位/ }));
    expect(active.onRevealOnGraph).toHaveBeenCalledWith(contractId);
    view.rerender(<ConceptGlossaryDialog {...active} open={false} />);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    view.rerender(<ConceptGlossaryDialog {...active} />);
    const row = screen.getByRole('row', { name: /采购协议/ });
    expect(search('列表')).toHaveValue('采购协议');
    expect(row).toHaveAttribute('data-glossary-row', contractId);
    await waitFor(() => expect(row).toHaveFocus());
    expect(
      screen.getByRole('region', { name: '业务对象列表' }).scrollLeft,
    ).toBe(80);

    fireEvent.click(within(row).getByRole('button', { name: /在画布定位/ }));
    view.rerender(<ConceptGlossaryDialog {...active} open={false} />);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const deleted = createDesktopFixture();
    deleted.entities = deleted.entities.filter(
      (entity) => entity.id !== contractId,
    );
    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        revision={2}
        graph={createDomainGraph(deleted)}
      />,
    );
    expect(
      await screen.findByText('原对象已移除或不在当前筛选结果中。'),
    ).toBeVisible();
    await waitFor(() => expect(search('列表')).toHaveFocus());
    expect(search('列表')).toHaveValue('采购协议');
  });

  it('recovers renamed objects by ID, falls back when a field is deleted, and clears recent history on workspace change', () => {
    const active = { ...props('glossary-project-one'), target: signedAt };
    const view = render(<ConceptGlossaryDialog {...active} />);
    expect(readerHeading('签署时间')).toHaveFocus();
    const modified = createDesktopFixture();
    modified.entities = modified.entities.map((entity) =>
      entity.id === contractId && entity.category === 'evidence'
        ? { ...entity, attributes: [], label: '更名后的采购协议' }
        : entity,
    );
    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        graph={createDomainGraph(modified)}
        revision={2}
      />,
    );
    expect(readerHeading('更名后的采购协议')).toBeVisible();
    expect(
      screen.getByText('请求的字段已失效，已显示所属对象。'),
    ).toBeVisible();
    expect(search('词典')).toHaveFocus();

    view.rerender(
      <ConceptGlossaryDialog {...active} requestId={2} target={contract} />,
    );
    choose('分类筛选', '最近查看');
    expect(
      within(screen.getByRole('navigation', { name: '概念索引' })).getByRole(
        'button',
        { name: /签署时间/ },
      ),
    ).toBeVisible();
    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        workspaceId="glossary-project-two"
        requestId={2}
        target={undefined}
      />,
    );
    choose('分类筛选', '最近查看');
    expect(screen.getByText('暂无最近查看。')).toBeVisible();
  });

  it('follows a new citation once while preserving glossary history and filters', async () => {
    const active = { ...props('glossary-citation'), target: contract };
    const view = render(<ConceptGlossaryDialog {...active} />);
    fireEvent.change(search('词典'), { target: { value: '采购' } });
    fireEvent.click(screen.getByRole('button', { name: '辨析概念' }));
    choose('对比概念', /^采购方 ·/);
    view.rerender(<ConceptGlossaryDialog {...active} open={false} />);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        followTerm={{ id: 1, term: contract }}
      />,
    );
    expect(readerHeading('概念辨析')).toHaveFocus();
    expect(
      screen.getByRole('columnheader', { name: /右侧 · 采购方 ·/ }),
    ).toBeVisible();

    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        followTerm={{ id: 2, term: signedAt }}
      />,
    );
    expect(readerHeading('签署时间')).toHaveFocus();
    expect(search('词典')).toHaveValue('采购');
    fireEvent.click(screen.getByRole('button', { name: '上一页' }));
    expect(readerHeading('概念辨析')).toHaveFocus();
    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        followTerm={{ id: 2, term: signedAt }}
      />,
    );
    expect(readerHeading('概念辨析')).toBeVisible();
    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        followTerm={{ id: 1, term: signedAt }}
      />,
    );
    expect(readerHeading('概念辨析')).toBeVisible();
  });

  it('separates previous glossary page from a return to the source and ignores late close focus', async () => {
    const active = {
      ...props('glossary-rapid'),
      target: contract,
      onReturn: vi.fn(),
      returnLabel: '返回故事',
    };
    const view = render(<ConceptGlossaryDialog {...active} />);
    fireEvent.change(search('词典'), { target: { value: 'signed_at' } });
    fireEvent.keyDown(search('词典'), { key: 'Enter' });
    expect(readerHeading('签署时间')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: '上一页' }));
    expect(readerHeading('采购协议')).toHaveFocus();
    expect(active.onReturn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '返回故事' }));
    expect(active.onReturn).toHaveBeenCalledOnce();

    view.rerender(
      <ConceptGlossaryDialog {...active} requestId={2} target={signedAt} />,
    );
    view.rerender(
      <ConceptGlossaryDialog
        {...active}
        requestId={3}
        target={{ kind: 'object', entityId: buyerOrgId }}
      />,
    );
    expect(readerHeading('采购方企业')).toHaveFocus();
    expect(active.onCloseAutoFocus).not.toHaveBeenCalled();
    fireEvent.keyDown(readerHeading('采购方企业'), { key: 'Escape' });
    expect(active.onClose).toHaveBeenCalledOnce();
    view.rerender(
      <ConceptGlossaryDialog {...active} requestId={3} open={false} />,
    );
    await waitFor(() => expect(active.onCloseAutoFocus).toHaveBeenCalledOnce());
  });
});
