import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createModelSession } from '@evidence/model-session';
import { createDesktopFixture } from '@evidence/desktop-testing';

import { projectStoryFacts } from '@evidence/model-core';
import { storyFlow } from '@evidence/desktop-testing/story';
import { StepEngineeringXRay } from '../StepEngineeringXRay';
const id = 'rule.quantity-invariant';
const expression = Array.from(
  { length: 50 },
  (_, index) => `contract.quantity > ${index}`,
).join(' && ');
const editorLabel = '采购数量的规则公式';

const setup = () => {
  const document = createDesktopFixture();
  const contract = document.entities.find(
    (entity) => entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
  )!;
  contract.attributes!.push({
    name: 'quantity',
    label: '采购数量',
    meaning: '合同约定采购数量。',
    valueType: 'int',
    required: true,
  });
  document.rules.push({
    type: 'rule',
    id,
    kind: 'invariant',
    trigger: {
      event: 'on_emit',
      subjectRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    },
    label: '采购数量',
    description: '采购数量应为正数。',
    contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    resultType: 'bool',
    expression,
    bindings: {
      contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
      otherAlias: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
    },
  });
  const session = createModelSession({ document });
  const inspector = (nodeId = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a') => {
    const flow = storyFlow();
    const index = flow.steps.findIndex(({ entityId }) => entityId === nodeId);
    return (
      <StepEngineeringXRay
        graph={session.getGraph()}
        scene={projectStoryFacts(flow, session.getDocument()).scenes[index]!}
      />
    );
  };
  const view = render(inspector());
  fireEvent.mouseDown(screen.getByRole('tab', { name: '业务规则' }), {
    button: 0,
  });
  const select = (nodeId?: string) => view.rerender(inspector(nodeId));
  return { session, select };
};

describe('entity invariants', () => {
  it('reads only bound invariants and shows each rule once', () => {
    const { select } = setup();
    expect(screen.getAllByText(id)).toHaveLength(1);
    const invariants = screen.getByRole('region', { name: '业务约束' });
    expect(within(invariants).getByText('采购数量应为正数。')).toBeVisible();
    select('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    expect(screen.queryByRole('region', { name: '业务约束' })).toBeNull();
  });

  it('shows the current expression without an editing or apply action', () => {
    const { session, select } = setup();
    const viewer = screen.getByRole('textbox', { name: editorLabel });
    expect(viewer).toHaveTextContent(expression);
    expect(viewer).toHaveAttribute('contenteditable', 'false');
    expect(
      screen.queryByRole('button', { name: /编辑 CEL|应用 CEL/ }),
    ).toBeNull();

    const before = session.getDocument();
    session.reloadDocument({
      ...before,
      rules: before.rules.map((rule) =>
        rule.id === id
          ? { ...rule, expression: 'contract.quantity > 2' }
          : rule,
      ),
    });
    select();
    expect(viewer).toHaveTextContent('contract.quantity > 2');
  });
});
