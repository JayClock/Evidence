import { describe, expect, it } from 'vitest';
import { loadFixtureModel } from '../../tests/support/fixtures.js';
import {
  resolveJourneyLineage,
  storyRehearsalValues,
  strictValidateDomainModel,
} from '../index.js';
import type {
  DomainJourneyAST,
  DomainStoryAST,
  StoryInstanceOverrides,
} from '@evidence/schema';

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
  values:
    workObjectRef === quote.id
      ? { expired_at: '2026-04-01T10:00:00Z', unit_price_minor_units: 50 }
      : {},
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
  prerequisiteBindings: [
    { targetRef: 'channel', providerStoryId: 'another-channel' },
  ],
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

function withInstanceOverrides(instanceOverrides: StoryInstanceOverrides) {
  return model({
    ...journey,
    prerequisiteBindings: [
      { ...journey.prerequisiteBindings[0]!, instanceOverrides },
    ],
  });
}

describe('journey lineage', () => {
  it('resolves a nested binding under a replacement, preserving the caller prefix and cutoff', () => {
    const document = model({
      ...journey,
      prerequisiteBindings: [
        { targetRef: 'channel', providerStoryId: 'another-channel' },
        {
          targetRef: 'another-channel#source',
          providerStoryId: 'alternative',
          stepId: 'offer',
          instanceOverrides: { label: '备选报价', timeShift: '-PT1H' },
        },
      ],
    });
    document.stories[1] = {
      ...document.stories[1]!,
      steps: [step('quote', 1, quote.id, ['source#quote'])],
      prerequisites: [
        { storyId: channel.id, alias: 'source', stepId: 'quote' },
      ],
    };
    document.stories.push({
      ...channel,
      id: 'alternative',
      steps: [step('offer', 1, quote.id), step('extra', 2, quote.id)],
    });
    expect(strictValidateDomainModel(document).issues).toEqual([]);
    const { steps } = resolveJourneyLineage(document, journey.id);
    expect(steps[0]).toMatchObject({
      ref: 'channel/source#offer',
      storyId: 'alternative',
      instanceLabel: '备选报价',
      step: { asOf: '2026-03-31T09:00:00Z' },
    });
    expect(steps[1]!.ref).toBe('channel#quote');
    expect(steps[1]!.resolveRef('source#quote')).toBe('channel/source#offer');
  });

  it('applies bindings in every delegation namespace and refuses an unreachable owner', () => {
    const document = model({
      ...journey,
      prerequisiteBindings: [
        { targetRef: 'provider#channel', providerStoryId: 'another-channel' },
      ],
    });
    document.stories[3] = {
      ...provider,
      prerequisites: [{ storyId: channel.id }],
    };
    const { steps } = resolveJourneyLineage(document, journey.id);
    expect(
      steps
        .filter((fact) => fact.storyId === 'another-channel')
        .map((fact) => fact.ref),
    ).toEqual([
      'customer/@first/channel#quote',
      'customer/@second/channel#quote',
    ]);
    document.journeys[0] = {
      ...document.journeys[0]!,
      rootStoryId: channel.id,
      roleBindings: [],
    };
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /unreachable prerequisite/u,
    );
  });

  it('rejects a cycle introduced by replacing a prerequisite', () => {
    const document = model({
      ...journey,
      prerequisiteBindings: [
        { targetRef: 'channel', providerStoryId: customer.id },
      ],
    });
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /cyclic story lineage/u,
    );
  });

  it('reports invalid and duplicate binding targets at the offending journey field', () => {
    const binding = { targetRef: 'channel', stepId: 'quote' };
    for (const targetRef of [
      'customer#channel',
      'missing',
      'unknown#channel',
    ]) {
      const document = model({
        ...journey,
        prerequisiteBindings: [binding, { ...binding, targetRef }],
      });
      expect(strictValidateDomainModel(document).issues).toContainEqual(
        expect.objectContaining({
          code: 'journey.binding',
          path: 'journeys[0].prerequisiteBindings[1].targetRef',
        }),
      );
    }
  });

  it('applies instance parameters to the substituted prerequisite and keeps authored facts unchanged', () => {
    const document = withInstanceOverrides({
      label: '提前报价',
      timeShift: '-P1D',
      steps: {
        quote: {
          asOf: '2026-03-30T14:00:00Z',
          values: { unit_price_minor_units: 900 },
        },
      },
    });
    expect(strictValidateDomainModel(document).issues).toEqual([]);
    const {
      steps: [instance],
    } = resolveJourneyLineage(document, journey.id);
    expect(instance).toMatchObject({
      ref: 'channel#quote',
      instanceLabel: '提前报价',
      step: { asOf: '2026-03-30T14:00:00Z' },
    });
    expect(storyRehearsalValues(instance!, quote, document.rules)).toEqual({
      expired_at: '2026-03-31T14:00:00Z',
      unit_price_minor_units: 900,
    });
    expect(document.stories[1]?.steps[0]?.values).toEqual({
      expired_at: '2026-04-01T10:00:00Z',
      unit_price_minor_units: 50,
    });
  });

  it('rejects an instance clock later than its downstream fact', () => {
    const document = withInstanceOverrides({ timeShift: '+PT1H' });
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /channel#quote.+customer#pay/u,
    );
    expect(
      strictValidateDomainModel(document).issues.map(({ message }) => message),
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining('after applying the rehearsal clock'),
      ]),
    );
  });

  it('rejects an override of a CEL-derived field and a step outside the replay', () => {
    const document = withInstanceOverrides({
      steps: { quote: { values: { unit_price_minor_units: 100 } } },
    });
    const attribute = document.entities
      .find(({ id }) => id === quote.id)!
      .attributes!.find(({ name }) => name === 'unit_price_minor_units')!;
    attribute.derivedByRuleRef = document.rules[0]!.id;
    expect(
      strictValidateDomainModel(document).issues.map(({ message }) => message),
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "unknown or non-input attribute 'unit_price_minor_units'",
        ),
      ]),
    );
    const unknown = withInstanceOverrides({
      steps: { missing: { asOf: now } },
    });
    expect(() => resolveJourneyLineage(unknown, journey.id)).toThrow(
      /unknown story instance step 'channel#missing'/u,
    );
  });

  it('rejects a cast override for a role unused by the effective provider', () => {
    const document = withInstanceOverrides({
      cast: [{ roleRef: role.id, name: '提供方' }],
    });
    expect(strictValidateDomainModel(document).issues).toContainEqual(
      expect.objectContaining({
        code: 'journey.binding',
        path: 'journeys[0].prerequisiteBindings[0].instanceOverrides.cast[0].roleRef',
      }),
    );
  });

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

describe('journeys through a breach', () => {
  function breachModel() {
    const document = model({
      ...journey,
      rootStoryId: 'late',
      prerequisiteBindings: [],
      roleBindings: [
        { ...journey.roleBindings[0]!, slotStepRef: 'customer#first' },
      ],
    });
    document.stories[2] = {
      ...customer,
      steps: [
        step('pay', 1, pay.id),
        step('first', 2, role.id, ['pay']),
        step('anchor', 3, pay.id, ['first']),
        step('second', 4, role.id),
      ],
    };
    document.stories.push({
      ...customer,
      id: 'late',
      kind: 'breach_branch',
      prerequisites: [],
      forkedFrom: { storyId: customer.id, stepId: 'anchor', asOf: now },
      steps: [step('claim', 1, pay.id)],
    });
    return document;
  }

  it('requires all reachable slots and rejects a slot after the fork', () => {
    const document = breachModel();
    expect(strictValidateDomainModel(document).issues).toEqual([]);
    expect(resolveJourneyLineage(document, journey.id).exception).toBe(true);
    document.journeys[0]!.roleBindings.push({
      ...journey.roleBindings[1]!,
      slotStepRef: 'customer#second',
    });
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /unreachable slot 'customer#second'/u,
    );
    document.journeys[0]!.roleBindings = [];
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /unbound evidence role slot 'customer#first'/u,
    );
  });

  it('never lets a prerequisite binding replace the fork parent', () => {
    const document = breachModel();
    document.journeys[0]!.prerequisiteBindings = [
      { targetRef: customer.id, providerStoryId: channel.id },
    ];
    expect(strictValidateDomainModel(document).issues).toContainEqual(
      expect.objectContaining({
        code: 'journey.binding',
        path: 'journeys[0].prerequisiteBindings[0].targetRef',
      }),
    );
  });

  it('rechecks a branch clock after applying a journey shift even without basedOn', () => {
    const document = breachModel();
    document.stories.push({
      ...customer,
      id: 'remedy',
      prerequisites: [{ storyId: 'late', alias: 'debt' }],
      steps: [step('resolve', 1, pay.id)],
    });
    document.journeys[0]!.rootStoryId = 'remedy';
    document.journeys[0]!.prerequisiteBindings = [
      { targetRef: 'debt', instanceOverrides: { timeShift: '-PT1H' } },
    ];
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /forkedFrom.asOf/u,
    );
  });

  it('rejects a replacement that introduces an uncited cross-contract breach', () => {
    const document = breachModel();
    document.stories.push({
      ...provider,
      id: 'recovery',
      inputs: [],
      prerequisites: [{ storyId: channel.id }],
      steps: [step('recovery', 1, receipt.id)],
    });
    document.journeys[0]!.rootStoryId = 'recovery';
    document.journeys[0]!.prerequisiteBindings = [
      { targetRef: channel.id, providerStoryId: 'late' },
    ];
    expect(strictValidateDomainModel(document).issues).toContainEqual(
      expect.objectContaining({
        code: 'journey.binding',
        path: 'journeys[0].prerequisiteBindings[0]',
        message: expect.stringContaining('cross-context remedy'),
      }),
    );
  });

  it('requires slots on parallel prerequisites even when the fork path has no later slots', () => {
    const document = breachModel();
    document.stories.push({
      ...customer,
      id: 'parallel',
      steps: customer.steps.slice(0, 2),
    });
    document.stories[4]!.prerequisites = [{ storyId: 'parallel' }];
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /unbound evidence role slot 'parallel#first'/u,
    );
    document.journeys[0]!.roleBindings.push({
      ...journey.roleBindings[0]!,
      slotStepRef: 'parallel#first',
    });
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('prevents a journey cutoff override from reintroducing normal completion', () => {
    const document = breachModel();
    document.stories.push({
      ...customer,
      id: 'remedy',
      prerequisites: [
        { storyId: 'late' },
        { storyId: customer.id, stepId: 'anchor' },
      ],
      steps: [step('resolve', 1, pay.id)],
    });
    document.journeys[0]!.rootStoryId = 'remedy';
    expect(resolveJourneyLineage(document, journey.id).exception).toBe(true);
    document.journeys[0]!.prerequisiteBindings = [
      { targetRef: customer.id, stepId: 'second' },
    ];
    expect(() => resolveJourneyLineage(document, journey.id)).toThrow(
      /past its fork cutoff/u,
    );
  });
});
