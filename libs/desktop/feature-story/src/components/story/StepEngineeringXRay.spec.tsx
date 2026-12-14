import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { projectStoryFacts } from '@evidence/model-core';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import { StepEngineeringXRay } from './StepEngineeringXRay';

it('shows the projected rejection for each counterexample on the story step', () => {
  const model = createDesktopStoryFixture();
  const story = model.stories[0]!;
  const step = story.steps[0]!;
  for (const kind of ['eligibility', 'precondition', 'invariant'] as const) {
    model.rules.push({
      id: `rule.${kind}`,
      type: 'rule',
      kind,
      label: kind,
      description: kind,
      contextRef: story.primaryContextRef,
      trigger: {
        event: kind === 'invariant' ? 'on_emit' : 'before_emit',
        subjectRef: step.workObjectRef,
      },
      bindings: {},
      expression: 'true',
      resultType: 'bool',
      counterexamples: [
        { id: 'sample', title: kind, storyId: story.id, atStepId: step.id },
      ],
    });
  }
  const scene = projectStoryFacts(storyFlow(), model).scenes[0]!;
  render(<StepEngineeringXRay scene={scene} expanded />);
  expect(screen.getByText('反例 · eligibility · HTTP 422')).toBeVisible();
  expect(screen.getByText('反例 · precondition · HTTP 409')).toBeVisible();
  expect(screen.getByText('反例 · invariant · HTTP 409')).toBeVisible();
});
