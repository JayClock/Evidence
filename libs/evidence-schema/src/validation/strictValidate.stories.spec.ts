import { describe, expect, it } from 'vitest';
import {
  strictValidateDomainModel,
  storyLineageFixtures,
  StoryStepASTSchema,
  type StoryStepAST,
  type DomainStoryAST,
} from '../index.js';
import {
  loadFixtureModel,
  requireParticipant,
} from '../../tests/support/fixtures.js';

const step: StoryStepAST = {
  id: 'pay',
  sequence: 1,
  actorRef: '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
  activity: '发起',
  workObjectRef: '05d382d1-d743-5da3-8985-3f8277790a2c',
  targetActorRef: '22667a55-c54f-56d5-a518-5e0c4b24d730',
  asOf: '2026-03-31T10:00:00Z',
  basedOn: [],
  values: {},
};
const parent: DomainStoryAST = {
  type: 'story',
  id: 'payment',
  title: '付款',
  kind: 'primary',
  steps: [step, { ...step, id: 'finish', sequence: 2, basedOn: ['pay'] }],
};
const child: DomainStoryAST = {
  ...parent,
  id: 'late',
  kind: 'breach_branch',
  forkedFrom: { storyId: 'payment', stepId: 'pay' },
  steps: [
    {
      ...step,
      basedOn: ['payment#pay'],
      expectedStatus: 422,
      inputs: { amount: -1 },
      expect: { '$.error': 'INVALID' },
    },
  ],
};
const validate = (...stories: DomainStoryAST[]) =>
  strictValidateDomainModel({ ...loadFixtureModel(), stories });

describe('domain story validation', () => {
  it('scopes equal step IDs to their owner and permits inherited inputs', () => {
    expect(validate(parent, child).issues).toEqual([]);
  });
  it('refuses a missing anchor, sibling, forward, rejected, or later dependency', () => {
    for (const ref of ['payment#finish', 'unknown', 'pay', 'other#pay'])
      expect(
        validate(parent, { ...child, steps: [{ ...step, basedOn: [ref] }] })
          .issues[0]?.code,
      ).toBe('story.dependency');
    for (const source of [
      { ...step, expectedStatus: 400 },
      { ...step, asOf: '2027-01-01T00:00:00Z' },
    ])
      expect(
        validate({ ...parent, steps: [source] }, child).issues[0]?.code,
      ).toBe('story.dependency');
    expect(
      validate(parent, {
        ...child,
        forkedFrom: { storyId: 'payment', stepId: 'absent' },
      }).issues[0]?.code,
    ).toBe('story.fork');
    expect(
      validate(
        { ...parent, forkedFrom: { storyId: 'late', stepId: 'pay' } },
        child,
      ).issues[0]?.code,
    ).toBe('story.fork');
  });
  it('validates roles, evidence, values, trigger rules and capture sources', () => {
    for (const patch of [
      { actorRef: '05d382d1-d743-5da3-8985-3f8277790a2c' },
      { targetActorRef: '1ad0b0d9-1b17-56e7-aeae-d04695799000' },
      { workObjectRef: '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634' },
      { values: { missing: true } },
      { values: { started_at: 'yesterday' } },
      { pathParameters: { id: { stepRef: 'absent', jsonpath: '$.id' } } },
    ])
      expect(
        validate({ ...parent, steps: [{ ...step, ...patch }] }).valid,
      ).toBe(false);
    expect(
      validate(parent, {
        ...child,
        forkedFrom: { ...child.forkedFrom!, triggerRuleRef: 'rule.ghost' },
      }).valid,
    ).toBe(false);
  });
  it('requires unique story and step identities and sequence numbers', () => {
    expect(validate(parent, parent).valid).toBe(false);
    for (const extra of [
      { ...step, id: 'also-pay' },
      { ...step, sequence: 2 },
    ])
      expect(validate({ ...parent, steps: [step, extra] }).valid).toBe(false);
  });
  it('validates ordered Domain fixtures and their use by branch evidence', () => {
    const model = loadFixtureModel();
    const product = requireParticipant(
      model,
      'eb9e26ab-ae49-573c-881a-61725c6e7b07',
    );

    const fixture = {
      id: 'product',
      workObjectRef: product.id,
      values: { product_code: 'A' },
    };
    const capture = { stepRef: 'payment#product', jsonpath: '$.id' };
    const withFixture = { ...parent, fixtures: [fixture] };
    const branch = {
      ...child,
      fixtures: [
        {
          ...fixture,
          id: 'variant',
          dependsOn: [capture.stepRef],
          pathParameters: { productId: capture },
        },
      ],
      steps: [
        {
          ...step,
          basedOn: ['variant'],
          pathParameters: { productId: capture },
        },
      ],
    };
    const check = (first: DomainStoryAST, second: DomainStoryAST = branch) =>
      strictValidateDomainModel({ ...model, stories: [first, second] });
    expect(check(withFixture).issues).toEqual([]);
    expect(
      storyLineageFixtures(
        new Map([
          [parent.id, withFixture],
          [child.id, branch],
        ]),
        child.id,
      ).map(({ storyId, fixture }) => `${storyId}#${fixture.id}`),
    ).toEqual(['payment#product', 'late#variant']);
    expect(
      check({ ...withFixture, steps: [{ ...step, workObjectRef: product.id }] })
        .issues,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'story.reference' }),
      ]),
    );
    for (const patch of [
      { workObjectRef: step.workObjectRef },
      { values: { product_code: 9 } },
      { dependsOn: ['pay'] },
      { actorRef: step.actorRef },
      { asOf: step.asOf },
      { id: 'pay' },
    ]) {
      expect(
        check({ ...withFixture, fixtures: [{ ...fixture, ...patch }] }).valid,
      ).toBe(false);
    }
    expect(
      check(withFixture, {
        ...branch,
        steps: [{ ...step, basedOn: ['product'] }],
      }).valid,
    ).toBe(false);
  });
  it('checks clocks, JSON facts and negative HTTP overrides', () => {
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    for (const patch of [
      { inputs: {} },
      { asOf: 'yesterday' },
      { asOf: '2026-02-30T00:00:00Z' },
      { values: cycle },
      { values: { amount: Infinity } },
      { expect: { error: true } },
      { basedOn: ['a', 'a'] },
      { expectedStatus: 201.5 },
    ])
      expect(StoryStepASTSchema.safeParse({ ...step, ...patch }).success).toBe(
        false,
      );
  });
  it('accepts optional narration and rejects the former step description', () => {
    const narration = '买方发出付款申请，待卖方核对到账情况。';
    expect(StoryStepASTSchema.parse({ ...step, narration }).narration).toBe(
      narration,
    );
    expect(StoryStepASTSchema.parse(step).narration).toBeUndefined();
    for (const patch of [{ narration: ' \n ' }, { description: narration }])
      expect(StoryStepASTSchema.safeParse({ ...step, ...patch }).success).toBe(
        false,
      );
  });
});
