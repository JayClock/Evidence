import { describe, expect, it } from 'vitest';

import {
  EVIDENCE_KIND_LABELS,
  type ContextEntityAST,
  type EntityAST,
} from './entity.js';
import {
  LIFECYCLE_STAGES,
  furthestLifecycleStage,
  isLifecycleStage,
  lifecycleStageOf,
  lifecycleStageOfContext,
  lifecycleStageRank,
} from './lifecycle.js';

const evidence = (
  kind: Extract<EntityAST, { category: 'evidence' }>['kind'],
): EntityAST => ({
  type: 'entity',
  id: `evidence.${kind}`,
  key: `evidence.${kind}`.replaceAll('_', '-'),
  category: 'evidence',
  kind,
  name: kind.replaceAll('_', ' '),
  label: EVIDENCE_KIND_LABELS[kind],
  contextRef: '4981de11-6b2c-54a2-ae19-497697c4e932',
});

const context = (kind: ContextEntityAST['kind']): ContextEntityAST => ({
  type: 'entity',
  id: `context.${kind}`,
  key: `context.${kind}`.replaceAll('_', '-'),
  category: 'context',
  kind,
  name: 'Procurement',
  label: '采购',
});

describe('lifecycle vocabulary', () => {
  it('orders the four stages from enquiry to delivery', () => {
    expect(LIFECYCLE_STAGES).toEqual([
      'rfp',
      'proposal',
      'contract',
      'fulfillment',
    ]);
    expect(lifecycleStageRank('rfp')).toBeLessThan(
      lifecycleStageRank('proposal'),
    );
    expect(lifecycleStageRank('proposal')).toBeLessThan(
      lifecycleStageRank('contract'),
    );
    expect(lifecycleStageRank('contract')).toBeLessThan(
      lifecycleStageRank('fulfillment'),
    );
  });

  it('rejects anything outside the four stages', () => {
    expect(isLifecycleStage('contract')).toBe(true);
    expect(isLifecycleStage('signed')).toBe(false);
    expect(isLifecycleStage(undefined)).toBe(false);
  });
});

describe('lifecycleStageOf', () => {
  it('maps each evidence kind onto its moment', () => {
    expect(lifecycleStageOf(evidence('rfp'))).toBe('rfp');
    expect(lifecycleStageOf(evidence('proposal'))).toBe('proposal');
    expect(lifecycleStageOf(evidence('contract'))).toBe('contract');
    expect(lifecycleStageOf(evidence('fulfillment_request'))).toBe(
      'fulfillment',
    );
    expect(lifecycleStageOf(evidence('fulfillment_confirmation'))).toBe(
      'fulfillment',
    );
    expect(lifecycleStageOf(evidence('other_evidence'))).toBeNull();
  });

  it('leaves supporting documents and anchored objects off the clock', () => {
    expect(
      lifecycleStageOf({
        type: 'entity',
        id: 'bab41fd4-d764-53a0-a8a0-5c0daca7879c',
        key: 'participant.buyer',
        category: 'participant',
        kind: 'party',
        name: 'Buyer',
        label: '买方',
      }),
    ).toBeNull();
    expect(
      lifecycleStageOf({
        type: 'entity',
        id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        key: 'role.buyer',
        category: 'role',
        kind: 'party',
        name: 'Buyer',
        label: '买方',
        contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
      }),
    ).toBeNull();
  });
});

describe('lifecycleStageOfContext', () => {
  it('keeps a contract Context on the hinge whatever it holds', () => {
    expect(
      lifecycleStageOfContext(context('contract'), [evidence('rfp')]),
    ).toBe('contract');
  });

  it('reads a domain Context as fulfillment work', () => {
    expect(lifecycleStageOfContext(context('domain'))).toBe('fulfillment');
  });

  it('takes the furthest stage among pre-contract members', () => {
    expect(lifecycleStageOfContext(context('pre_contract'))).toBe('rfp');
    expect(
      lifecycleStageOfContext(context('pre_contract'), [evidence('rfp')]),
    ).toBe('rfp');
    expect(
      lifecycleStageOfContext(context('pre_contract'), [
        evidence('rfp'),
        evidence('proposal'),
      ]),
    ).toBe('proposal');
  });
});

describe('furthestLifecycleStage', () => {
  it('keeps the later stage and treats null as unset', () => {
    expect(furthestLifecycleStage(null, 'proposal')).toBe('proposal');
    expect(furthestLifecycleStage('fulfillment', null)).toBe('fulfillment');
    expect(furthestLifecycleStage('proposal', 'rfp')).toBe('proposal');
    expect(furthestLifecycleStage('contract', 'fulfillment')).toBe(
      'fulfillment',
    );
  });
});
