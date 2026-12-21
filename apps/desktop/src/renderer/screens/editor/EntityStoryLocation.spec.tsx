import { fireEvent, render, screen } from '@testing-library/react';
import { storyFlow } from '@evidence/desktop-testing/story';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  createDomainGraph,
  createWorkspaceSearchRecords,
} from '@evidence/model-core';
import { expect, it, vi } from 'vitest';
import {
  EntityStoryLocation,
  indexEntityStoryTargets,
} from './EntityStoryLocation';

it('locates the selected act when the same authored step appears twice in one journey', async () => {
  const flow = storyFlow('subscription-journey');
  const signing = flow.steps[0]!;
  const first = {
    ...signing,
    ref: 'subscription-journey/first#sign',
    instanceLabel: '第一幕',
  };
  const second = {
    ...signing,
    ref: 'subscription-journey/second#sign',
    instanceLabel: '第二幕',
    sequence: 2,
  };
  const records = createWorkspaceSearchRecords(
    createDomainGraph(createDesktopFixture()),
    [
      {
        ...flow,
        journey: true,
        source: 'authored',
        steps: [first, second],
      },
    ],
  );
  const targets = indexEntityStoryTargets(records);
  const onLocate = vi.fn();
  render(
    <EntityStoryLocation
      label="定位关联故事"
      targets={targets.get(signing.entityId)}
      onLocate={onLocate}
    />,
  );
  fireEvent.keyDown(screen.getByRole('button', { name: '定位关联故事' }), {
    key: 'Enter',
  });
  fireEvent.click(
    await screen.findByRole('menuitem', { name: /第二幕 · 第 2 步/ }),
  );
  expect(onLocate).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      flowId: flow.flowId,
      stepKey: second.ref,
    }),
  );
});
