import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DomainModelDocument } from '@evidence/schema';
import { createDomainGraph } from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { AttributeDataGridCard } from './AttributeDataGrid';

/**
 * The shared fixture plus the two fields this file is about: a contract
 * parameter and a request amount whose provider nobody has decided yet.
 */
const createFixture = (): DomainModelDocument => {
  const document = createDesktopFixture();

  return {
    ...document,
    entities: document.entities.map((entity) => {
      if (entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a') {
        return {
          ...entity,
          attributes: [
            ...(entity.attributes ?? []),
            {
              name: 'quantity',
              label: '合同数量（Contract Quantity）',
              meaning: '合同约定的采购数量。',
              valueType: 'int' as const,
              required: true,
              keyData: true,
            },
          ],
        };
      }

      if (entity.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd') {
        return {
          ...entity,
          attributes: [
            ...(entity.attributes ?? []),
            {
              name: 'penalty_amount',
              label: '违约金（Penalty）',
              meaning: '待补充提供方与算法。',
              valueType: 'money' as const,
              required: false,
              keyData: true,
            },
          ],
        };
      }

      return entity;
    }),
  };
};

const setup = (
  entityId: string,
  actions?: Pick<
    React.ComponentProps<typeof AttributeDataGridCard>,
    'quickMutate' | 'onDispatchIntent'
  >,
) => {
  const graph = createDomainGraph(createFixture());
  render(
    <AttributeDataGridCard
      entity={graph.getEntity(entityId)!}
      graph={graph}
      {...actions}
    />,
  );
};

const expand = (attribute: string) => {
  fireEvent.click(
    screen.getByRole('button', { name: `${attribute} 字段详情` }),
  );
};

describe('AttributeDataGrid', () => {
  it('shows attribute types and constraints without add, remove, or edit controls', () => {
    setup('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a');
    const trigger = screen.getByRole('button', { name: 'signed_at 字段详情' });
    expect(trigger).toHaveTextContent('signed_at: timestamp');
    const row = within(trigger);
    expect(row.getByText('只读')).toBeVisible();
    expect(row.getByText('服务端打点')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /添加属性|删除属性/ }),
    ).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('summarizes outstanding decisions without expanding a row', () => {
    setup('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    const row = screen.getByRole('button', { name: 'penalty_amount 字段详情' });
    expect(row).toHaveTextContent('待确认');
    expect(row).toHaveTextContent('可选');
  });

  it('shows a declared provider beneath the corresponding attribute', () => {
    setup('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a');
    expect(screen.queryByText('合同参数（Contract Term）')).toBeNull();
    expand('signed_at');
    expect(screen.getByText('合同参数（Contract Term）')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'signed_at 字段详情' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows an unresolved provider without offering to bind or clear it', () => {
    setup('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    expand('penalty_amount');
    expect(screen.getByText(/penalty_amount.*仍待决策/)).toBeVisible();
    expect(screen.getByText('未声明派生规则')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /绑定派生规则|取消核心要素标记/ }),
    ).toBeNull();
  });

  it('locks a request input directly and asks AI about a field without a derivation', () => {
    const quickMutate = {
      renameEntity: vi.fn(),
      renameRelationship: vi.fn(),
      updateCardinality: vi.fn(),
      rebindResponsibleRole: vi.fn(),
      deleteSelection: vi.fn(),
      lockRequestInput: vi.fn(() => true),
    };
    const onDispatchIntent = vi.fn(async () => true);
    setup('9f790b4d-f91f-59f1-afa0-5408679f49dd', {
      quickMutate,
      onDispatchIntent,
    });
    expand('penalty_amount');
    fireEvent.click(screen.getByRole('button', { name: '设为入参' }));
    expect(quickMutate.lockRequestInput).toHaveBeenCalledExactlyOnceWith(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      'penalty_amount',
    );
    fireEvent.click(screen.getByRole('button', { name: 'AI 设为派生' }));
    expect(onDispatchIntent).toHaveBeenCalledExactlyOnceWith({
      focus: {
        kind: 'entities',
        nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
      },
      prompt: expect.stringMatching(/交付请求.*penalty_amount.*业务计算依据/),
    });
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
