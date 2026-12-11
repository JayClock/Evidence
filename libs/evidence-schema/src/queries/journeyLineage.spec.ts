import { describe, expect, it } from 'vitest';
import { loadFixtureModel } from '../../tests/support/fixtures.js';
import {
  resolveJourneyLineage,
  strictValidateDomainModel,
  type DomainJourneyAST,
  type DomainStoryAST,
} from '../index.js';

const fixture = loadFixtureModel();
function entity(key: string) {
  const item = fixture.entities.find((candidate) => candidate.key === key);
  if (!item || !('contextRef' in item))
    throw new Error(`unknown contextual entity '${key}'`);
  return item;
}
const pay = entity('request.payment');
const role = entity('role.payment-proof');
const receipt = entity('confirmation.wechat-payment');
const quote = entity('proposal.product-quotation');
const actorRef = entity('role.buyer').id;
const now = '2026-03-31T10:00:00Z';
const step = (
  id: string,
  sequence: number,
  workObjectRef: string,
  basedOn: string[] = [],
) => ({
  id,
  sequence,
  workObjectRef,
  basedOn,
  actorRef,
  asOf: now,
  activity: '签发',
  values: {},
});
const channel: DomainStoryAST = {
  type: 'story',
  kind: 'primary',
  id: 'channel',
  title: '询价',
  primaryContextRef: quote.contextRef!,
  steps: [step('quote', 1, quote.id)],
};
const customer: DomainStoryAST = {
  type: 'story',
  kind: 'primary',
  id: 'customer',
  title: '采购',
  primaryContextRef: pay.contextRef!,
  prerequisites: [{ storyId: channel.id }],
  steps: [
    step('pay', 1, pay.id, ['channel#quote']),
    step('first', 2, role.id, ['pay']),
    step('second', 3, role.id, ['first']),
    {
      ...step('settle', 4, pay.id, ['second']),
      pathParameters: { proof: { stepRef: 'first', jsonpath: '$.id' } },
    },
  ],
};
const provider: DomainStoryAST = {
  type: 'story',
  kind: 'primary',
  id: 'provider',
  title: '代付',
  primaryContextRef: receipt.contextRef!,
  inputs: [{ id: 'request', entityRef: pay.id }],
  steps: [step('receipt', 1, receipt.id, ['request'])],
};
const journey: DomainJourneyAST = {
  type: 'journey',
  id: 'checkout',
  title: '采购并结清',
  rootStoryId: customer.id,
  prerequisiteOverrides: { channel: 'another-channel' },
  roleBindings: ['first', 'second'].map((slotStepRef) => ({
    slotStepRef,
    providerStoryId: provider.id,
    returnStepId: 'receipt',
    inputBindings: { request: 'pay' },
  })),
};
const model = (composition = journey) => ({
  ...structuredClone(fixture),
  stories: [channel, { ...channel, id: 'another-channel' }, customer, provider],
  journeys: [composition],
});

describe('journey lineage', () => {
  it('retains the prerequisite alias, isolates repeated calls, and redirects dependencies and captures', () => {
    expect(strictValidateDomainModel(model()).issues).toEqual([]);
    const { steps } = resolveJourneyLineage(model(), journey.id);
    expect(steps.map(({ ref, storyId }) => [ref, storyId])).toEqual([
      ['channel#quote', 'another-channel'],
      ['customer#pay', 'customer'],
      ['customer/@first/provider#receipt', 'provider'],
      ['customer/@second/provider#receipt', 'provider'],
      ['customer#settle', 'customer'],
    ]);
    expect(steps[2]).toMatchObject({
      origin: 'delegated',
      callStack: [
        {
          parentStoryId: 'customer',
          slotStepId: 'first',
          roleEntityRef: role.id,
        },
      ],
    });
    expect(steps[2]!.resolveRef('request')).toBe('customer#pay');
    expect(steps[4]!.resolveRef('second')).toBe(steps[3]!.ref);
    expect(steps[4]!.resolveRef('first')).toBe(steps[2]!.ref);
  });

  it.each<Partial<DomainJourneyAST['roleBindings'][number]>>([
    { slotStepRef: 'pay' },
    { returnStepId: 'absent' },
    { inputBindings: {} },
    { inputBindings: { request: 'settle' } },
    { inputBindings: { request: 'channel#quote' } },
  ])('rejects invalid bindings: %j', (patch) => {
    const result = strictValidateDomainModel(
      model({
        ...journey,
        roleBindings: [
          { ...journey.roleBindings[0]!, ...patch },
          journey.roleBindings[1]!,
        ],
      }),
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: 'journey.binding' }),
    );
  });

  it('passes a caller input through a nested delegation', () => {
    const document = model();
    const nestedRole = {
      ...role,
      id: 'b4a2c1c8-820d-5fc6-9f21-75fd6a3cec82',
      contextRef: provider.primaryContextRef,
    };
    const returned = entity('confirmation.payment');
    document.entities.push(nestedRole);
    document.relationships.push({
      type: 'relationship',
      id: 'relation.nested-payment',
      label: '扮演到账依据',
      kind: 'plays_role',
      sourceRef: returned.id,
      targetRef: nestedRole.id,
    });
    document.stories[3] = {
      ...provider,
      steps: [
        step('nested', 1, nestedRole.id, ['request']),
        step('receipt', 2, receipt.id, ['nested']),
      ],
    };
    document.stories.push({
      ...customer,
      id: 'nested-provider',
      prerequisites: [],
      inputs: [{ id: 'request', entityRef: pay.id }],
      steps: [step('returned', 1, returned.id, ['request'])],
    });
    document.journeys[0] = {
      ...journey,
      roleBindings: [
        ...journey.roleBindings,
        {
          slotStepRef: 'provider#nested',
          providerStoryId: 'nested-provider',
          returnStepId: 'returned',
          inputBindings: { request: 'request' },
        },
      ],
    };
    const { steps } = resolveJourneyLineage(document, journey.id);
    const nested = steps.find(({ storyId }) => storyId === 'nested-provider')!;
    expect(nested.callStack?.map(({ slotStepId }) => slotStepId)).toEqual([
      'first',
      'nested',
    ]);
    expect(nested.resolveRef('request')).toBe('customer#pay');
    expect(
      steps.find(({ storyId }) => storyId === 'provider')?.resolveRef('nested'),
    ).toBe(nested.ref);
  });

  it('rejects a return dated after its slot', () => {
    const document = model();
    document.stories[3] = {
      ...provider,
      steps: [{ ...provider.steps[0]!, asOf: '2026-04-01T10:00:00Z' }],
    };
    expect(strictValidateDomainModel(document).issues).toContainEqual(
      expect.objectContaining({
        code: 'journey.binding',
        path: 'journeys[0].roleBindings[0].returnStepId',
      }),
    );
  });

  it('rejects a dependency cycle through a provider', () => {
    const document = model();
    document.stories[3] = {
      ...provider,
      prerequisites: [{ storyId: customer.id, stepId: 'pay' }],
    };
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /cyclic journey/,
    );
  });

  it.each(['primary', 'breach_branch'] as const)(
    'rejects foreign work objects in a %s story',
    (kind) => {
      const document = model();
      document.journeys = [];
      document.stories.push({
        ...customer,
        id: 'foreign',
        kind,
        ...(kind === 'breach_branch' && {
          forkedFrom: { storyId: customer.id, stepId: 'pay' },
        }),
        steps: [step('foreign', 1, receipt.id)],
      });
      expect(strictValidateDomainModel(document).issues).toContainEqual(
        expect.objectContaining({
          code: 'story.reference',
          path: 'stories[4].steps[0].workObjectRef',
        }),
      );
    },
  );
});
