import { synthesizeReadStories } from '../projection/synthesizeReads.js';
import type { DomainModelDocument, StoryStepAST } from '@evidence/schema';
import {
  addPaymentFulfillment,
  createProcurementBaseModel,
} from './procurement.js';

export const EXAMPLE_AS_OF = '2026-03-31T10:00:00Z';
/** Full model examples also remain valid OpenAPI request/response documentation. */
export const createAcceptanceModel = (): DomainModelDocument => {
  const model = addPaymentFulfillment(createProcurementBaseModel());
  // Several requests can belong to one agreement: the confirmation must capture requestId.
  model.relationships.find(
    (edge) =>
      edge.sourceRef === '186b3e07-8be8-5cea-ad93-f899c416d066' &&
      edge.targetRef === '99473381-f84a-57cd-a9e8-8d41c8866698',
  )!.sourceCardinality = { min: 0, max: 'many' };
  const step = (
    id: string,
    sequence: number,
    actorRef: string,
    activity: string,
    workObjectRef: string,
    values: Record<string, unknown>,
    basedOn: string[] = [],
  ): StoryStepAST => ({
    id,
    sequence,
    actorRef,
    activity,
    workObjectRef,
    values,
    asOf: EXAMPLE_AS_OF,
    basedOn,
  });
  model.stories.push({
    type: 'story',
    id: 'payment',
    kind: 'primary',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    title: '采购付款',
    steps: [
      step(
        'signed',
        1,
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '签署',
        '99473381-f84a-57cd-a9e8-8d41c8866698',
        {
          id: 'agreement-001',
          signed_at: EXAMPLE_AS_OF,
        },
      ),
      step(
        'requested',
        2,
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        '发起',
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        {
          id: 'request-001',
          quantity: 10,
          unit_price: 50,
          started_at: EXAMPLE_AS_OF,
          expired_at: '2026-04-01T10:00:00Z',
        },
        ['signed'],
      ),
      step(
        'confirmed',
        3,
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '确认',
        '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        {
          id: 'confirmation-001',
          total_amount: 500,
          confirmed_at: EXAMPLE_AS_OF,
        },
        ['requested'],
      ),
    ],
  });
  model.readStories = synthesizeReadStories(model);
  return model;
};
