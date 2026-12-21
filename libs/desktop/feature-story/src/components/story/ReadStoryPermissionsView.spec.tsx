import { fireEvent, render, screen } from '@testing-library/react';
import { WorkbenchDialog } from '@evidence/desktop-ui-kit';
import { createDomainGraph } from '@evidence/model-core';
import type { ReadStoryAST } from '@evidence/schema';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { reviewRoute } from '@evidence/desktop-testing/liveDelivery';
import { expect, it, vi } from 'vitest';
import { ReadStoryPermissionsView } from './ReadStoryPermissionsView';

it('uses read step bindings and projected visible fields, with a read-only gap for an unbound operation', () => {
  const graph = createDomainGraph(createDesktopFixture());
  const story: ReadStoryAST = {
    type: 'read_story',
    id: 'read-contract',
    title: '查阅协议',
    origin: 'ai_derived',
    primaryContextRef: 'sales',
    steps: [
      {
        id: 'item',
        sequence: 1,
        readKind: 'canonical_detail',
        targetEntityRef: 'contract',
        actorRef: 'role.buyer',
      },
      {
        id: 'list',
        sequence: 2,
        readKind: 'top_level_collection',
        targetEntityRef: 'contract',
        actorRef: 'role.seller',
      },
    ],
  };
  const onEditPermissions = vi.fn();
  const visible = {
    name: 'title',
    label: '协议标题',
    meaning: '协议的业务名称',
    required: true,
    reason: 'caller',
    valueType: 'string',
  } as const;
  const route = reviewRoute('bound', 'read', {
    method: 'GET',
    path: '/contracts/{id}',
    entityRef: 'contract',
    contextRef: 'sales',
    outputFields: [
      visible,
      { ...visible, name: 'privateNote', label: '内部备注' },
    ],
    responseFields: [visible],
  });
  render(
    <ReadStoryPermissionsView
      graph={graph}
      story={story}
      routes={[route, { ...route, id: 'different', path: '/contracts' }]}
      readBindings={[
        {
          ref: 'read-contract#item',
          storyId: 'story-contract',
          stepId: 'item',
          routeId: 'bound',
          contextRef: 'sales',
          allowedPartyRoleRefs: ['role.buyer'],
        },
      ]}
      onEditPermissions={onEditPermissions}
    />,
  );
  expect(screen.getByText('协议标题')).toBeVisible();
  expect(screen.queryByText('内部备注')).toBeNull();
  expect(screen.getByText('此查阅步骤缺少有效的读取操作绑定。')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(onEditPermissions).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '在交付中心编辑权限' }));
  expect(onEditPermissions).toHaveBeenCalledExactlyOnceWith({
    storyId: story.id,
    stepRef: 'read-contract#item',
    routeId: route.id,
  });
  expect(story.origin).toBe('ai_derived');
});

it('focuses the requested read step when consecutive steps target the same resource', async () => {
  const graph = createDomainGraph(createDesktopFixture());
  const story: ReadStoryAST = {
    type: 'read_story',
    origin: 'ai_derived',
    id: 'inventory',
    title: '查阅库存',
    primaryContextRef: 'sales',
    steps: [
      {
        id: 'first',
        sequence: 1,
        readKind: 'canonical_detail',
        targetEntityRef: 'resource',
        actorRef: 'role.buyer',
      },
      {
        id: 'second',
        sequence: 2,
        readKind: 'canonical_detail',
        targetEntityRef: 'resource',
        actorRef: 'role.buyer',
      },
    ],
  };
  render(
    <WorkbenchDialog
      open
      busy={false}
      size="lg"
      title="查阅权限"
      description={story.title}
      onClose={vi.fn()}
    >
      <ReadStoryPermissionsView
        story={story}
        graph={graph}
        selectedStepRef="inventory#second"
      />
    </WorkbenchDialog>,
  );
  const second = await screen.findByRole('heading', {
    name: /第 2 步/,
    current: 'step',
  });
  expect(second).toHaveFocus();
  expect(screen.getByRole('heading', { name: /第 1 步/ })).not.toHaveAttribute(
    'data-dialog-autofocus',
  );
});
