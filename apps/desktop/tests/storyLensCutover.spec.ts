import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { projectDeliverables } from '@evidence/delivery-pipeline';
import { useStoryNavigation } from '@evidence/desktop-feature-story';
import {
  applyStoryAnalysis,
  buildFmCheckReport,
  createStoryIndex,
  projectModelStories,
} from '@evidence/model-core';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import { createModelSession, executeOperator } from '@evidence/model-session';
import { previewDelivery, startChainDebug } from '@evidence/runtime';
import type { DomainModelDocument } from '@evidence/schema';
import {
  procurementReviewRoot,
  deliveryDecisionId,
  directOrderId,
  directOrderStep,
  loadStoryLensScenario,
  paymentDecisionId,
  paymentDisputeId,
  storyLensPreviewDraft,
  storyLensScenarios,
} from './fixtures/storyLensCutover';

const stepIds = ['sign', 'bill', 'pay', 'ship', 'deliver', 'invoice', 'issued'];
const paymentProof = 'direct-order-payment-trace';
const invoiceNumber = 'direct-order-invoice';

const strictDelivery = (document: DomainModelDocument) =>
  projectDeliverables(document, {
    openapi: true,
    tests: true,
    effectiveConfig: resolveWorkspaceConfig(
      readWorkspaceConfig(procurementReviewRoot),
    ),
  });

const readStory = (document: DomainModelDocument) =>
  createStoryIndex(document).read(directOrderId);

const confirm = (id: string) => ({
  operator: 'resolve_assumptions' as const,
  input: { resolutions: [{ id, action: 'confirm' as const }] },
});

const acceptProof = {
  operator: 'review_dispute',
  input: { id: paymentDisputeId, status: 'accepted' },
} as const;

it.each(storyLensScenarios)(
  'projects and checks the %s procurement scene',
  async (scenario) => {
    const { document, baseDocument } = await loadStoryLensScenario(scenario);
    const draft = storyLensPreviewDraft(scenario, document);
    const loadable = buildFmCheckReport({ model: document });
    expect(loadable.report.errors).toEqual([]);
    expect(draft.rules).toEqual(baseDocument.rules);
    const missing = scenario === 'missing' || scenario === 'combined';
    const badTotal = scenario === 'rule';
    const expectedPrefix = missing ? 6 : badTotal ? 0 : 7;
    const preview = await previewDelivery({
      rootPath: procurementReviewRoot,
      document: draft,
      baseDocument,
      revision: 1,
    });
    const readiness = preview.storyReadiness.find(
      ({ storyId }) => storyId === directOrderId,
    );
    expect(readiness).toMatchObject({
      totalSteps: 7,
      compiledPrefixLength: expectedPrefix,
      fullyReady: expectedPrefix === 7,
    });
    const { selected, flows } = projectModelStories(draft, {
      preferredFlowId: directOrderId,
      readiness: preview.storyReadiness,
    });
    expect(selected?.projection.scenes.map(({ stepId }) => stepId)).toEqual(
      stepIds,
    );
    const flow = selected!.flow;
    expect(flow.flowId).toBe(directOrderId);
    expect(flow.steps[0]?.values.total_amount_minor).toBe(4500);
    expect(flow.steps[2]?.values).toMatchObject({
      paid_minor: 4500,
      payment_proof_id: paymentProof,
    });
    expect(flow.steps[6]?.values.invoice_number).toBe(
      missing ? undefined : invoiceNumber,
    );
    expect(flow.prefixProgress).toMatchObject({
      totalCount: 7,
      compiledCount: expectedPrefix,
    });

    const { result } = renderHook(() =>
      useStoryNavigation(document, flows, directOrderId),
    );
    const expectedInbox = [
      ...(scenario === 'decisions' || scenario === 'combined'
        ? [
            { id: paymentDecisionId, kind: 'assumption', sequence: 2 },
            { id: deliveryDecisionId, kind: 'assumption', sequence: 4 },
          ]
        : []),
      ...(scenario === 'dispute' || scenario === 'combined'
        ? [{ id: paymentDisputeId, kind: 'dispute', sequence: 3 }]
        : []),
    ];
    expect(result.current.inbox).toMatchObject(
      expectedInbox.map((item) => ({ ...item, flowId: directOrderId })),
    );
    expect(result.current.pendingAssumptionCount).toBe(
      expectedInbox.filter(({ kind }) => kind === 'assumption').length,
    );

    const compiledWrites =
      preview.acceptanceFlows
        .find(({ id }) => id === directOrderId)
        ?.steps.filter(({ method }) => method === 'POST')
        .map(({ ref }) => ref) ?? [];
    expect(compiledWrites).toEqual(
      stepIds.slice(0, expectedPrefix).map((id) => `${directOrderId}#${id}`),
    );

    if (missing || badTotal) {
      const fieldName = missing ? 'invoice_number' : 'total_amount_minor';
      const stepId = missing ? 'issued' : 'sign';
      expect(readiness).toMatchObject({
        frontierStepId: stepId,
        frontierStepSequence: expectedPrefix + 1,
        frontierCategory: 'example',
      });
      expect(
        readiness!.steps.filter(({ ownGaps }) => ownGaps.length),
      ).toMatchObject([
        {
          stepId,
          ownGaps: [
            {
              fieldName,
              kind: missing
                ? 'missing_required_observation'
                : 'invalid_example_attribute',
            },
          ],
        },
      ]);
      expect(preview.issues).toContainEqual(
        expect.objectContaining({
          code: 'FM_INVALID',
          severity: 'block',
          message: expect.stringContaining(fieldName),
        }),
      );
      expect(
        preview.storyReadiness.find(
          ({ storyId }) => storyId === 'order-from-quotation',
        ),
      ).toMatchObject({ fullyReady: true });
      await expect(
        startChainDebug(
          {
            id: scenario,
            rootPath: procurementReviewRoot,
            flowId: directOrderId,
            document: draft,
            target: { mode: 'stub' },
          },
          new AbortController().signal,
        ),
      ).rejects.toThrow(fieldName);
      await expect(strictDelivery(draft)).rejects.toThrow(
        new RegExp(`FM_INVALID: .*${fieldName}`),
      );
    } else {
      expect(
        preview.issues.filter(({ severity }) => severity === 'block'),
      ).toEqual([]);
    }

    if (badTotal) {
      expect(
        selected!.projection.scenes[0]?.documentCard.calculation,
      ).toBeUndefined();
      expect(directOrderStep(draft, 'sign').values).toMatchObject({
        quantity: 3,
        unit_price_minor: 1500,
        total_amount_minor: 4400,
      });
      expect(flow.steps.every(({ asOf }) => asOf)).toBe(true);
      expect(
        document.rules.find(({ id }) => id === 'rule.order-total'),
      ).toMatchObject({
        expression: 'order.quantity * order.unit_price_minor',
      });
      expect(readiness!.steps.map(({ status }) => status)).toEqual([
        'frontier',
        ...Array(6).fill('waiting_upstream'),
      ]);
    }
    if (scenario === 'normal') {
      expect(document).toEqual(baseDocument);
      const raw = readStory(draft).projection;
      expect(raw.prefixProgress).toBeUndefined();
      const analysis = preview.storyAnalysis?.find(
        ({ flowId }) => flowId === directOrderId,
      );
      if (!analysis) throw Error('Missing direct order analysis');
      const analyzed = applyStoryAnalysis(raw, analysis);
      expect(analyzed.prefixProgress).toMatchObject({
        totalCount: 7,
        compiledCount: 7,
      });
      expect(analyzed.scenes[0]?.documentCard.calculation).toBe(
        '订单总价 = 3 件 × ¥15.00 = ¥45.00',
      );
      expect(analyzed.scenes[0]?.documentCard.systemFields).toContainEqual(
        expect.objectContaining({
          name: 'total_amount_minor',
          value: '¥45.00',
          origin: 'derived',
        }),
      );
      const { compiledAcceptance } = await strictDelivery(document);
      const flow = compiledAcceptance?.plan.data.flows.find(
        ({ id }) => id === directOrderId,
      );
      const writes =
        flow?.steps.filter(({ route }) => route.method === 'POST') ?? [];
      expect(writes.map(({ occurrenceId }) => occurrenceId)).toEqual(
        compiledWrites,
      );
      expect(writes[0]?.assertions).toMatchObject({
        '$["total_amount_minor"]': 4500,
      });
      expect(writes[6]?.assertions).toMatchObject({
        '$["invoice_number"]': invoiceNumber,
      });
    }
  },
);

it('D01 keeps all seven examples when the asserted price conflicts with the rule', async () => {
  const { document, baseDocument } = await loadStoryLensScenario('normal');
  const sign = directOrderStep(document, 'sign');
  sign.expect = { ...sign.expect, '$["total_amount_minor"]': 4400 };
  const preview = await previewDelivery({
    rootPath: procurementReviewRoot,
    document,
    baseDocument,
    revision: 1,
  });
  const story = preview.storyReadiness.find(
    ({ storyId }) => storyId === directOrderId,
  );
  expect(story).toMatchObject({
    totalSteps: 7,
    compiledPrefixLength: 0,
    fullyReady: false,
  });
  expect(
    story?.steps.filter(({ ownGaps }) =>
      ownGaps.every(({ category }) => category !== 'example'),
    ),
  ).toHaveLength(7);
  expect(story?.steps[0]?.ownGaps).toMatchObject([
    {
      kind: 'rule_failure',
      fieldName: 'total_amount_minor',
      ruleFailure: {
        ruleId: 'rule.order-total',
        values: { actual: 4400, expected: 4500 },
      },
    },
  ]);
});

it('keeps review targets independent, requires human confirmation, and preserves the invoice gap', async () => {
  const { document, baseDocument, scenario } =
    await loadStoryLensScenario('combined');
  const session = createModelSession({ document });
  const current = () => session.getDocument();
  const live = await previewDelivery({
    rootPath: procurementReviewRoot,
    document: storyLensPreviewDraft(scenario, current()),
    baseDocument,
    revision: 1,
  });
  const { flows } = createStoryIndex(current());
  const { result, rerender } = renderHook(
    ({ document, reviewJump }) =>
      useStoryNavigation(document, flows, directOrderId, reviewJump),
    {
      initialProps: {
        document: current(),
        reviewJump: { assumptionId: paymentDecisionId },
      },
    },
  );
  const counts = () => [
    result.current.pendingAssumptionCount,
    result.current.inbox.length,
  ];
  expect(counts()).toEqual([2, 3]);

  expect(result.current.nextAssumption).toMatchObject({
    id: deliveryDecisionId,
    sequence: 4,
  });
  expect(result.current.nextInStory).toMatchObject({
    id: paymentDisputeId,
    sequence: 3,
  });
  const deliveryDecision = current().assumptions!.find(
    ({ id }) => id === deliveryDecisionId,
  );
  const dispute = current().disputes![0];
  session.dispatch(confirm(paymentDecisionId));
  expect(
    current().assumptions!.find(({ id }) => id === paymentDecisionId)?.status,
  ).toBe('user_confirmed');
  expect(
    current().assumptions!.find(({ id }) => id === deliveryDecisionId),
  ).toEqual(deliveryDecision);
  expect(current().disputes).toEqual([dispute]);
  rerender({
    document: current(),
    reviewJump: { assumptionId: paymentDecisionId },
  });
  expect(counts()).toEqual([1, 2]);

  session.dispatch(acceptProof);
  rerender({
    document: current(),
    reviewJump: { assumptionId: paymentDecisionId },
  });
  expect(counts()).toEqual([1, 1]);
  session.dispatch(confirm(deliveryDecisionId));
  rerender({
    document: current(),
    reviewJump: { assumptionId: deliveryDecisionId },
  });
  expect(counts()).toEqual([0, 0]);
  expect(current().stories).toEqual(baseDocument.stories);
  expect(current().rules).toEqual(baseDocument.rules);
  const rechecked = await previewDelivery({
    rootPath: procurementReviewRoot,
    document: storyLensPreviewDraft(scenario, current()),
    baseDocument,
    revision: 2,
  });
  expect(rechecked.storyReadiness).toEqual(live.storyReadiness);
  expect(session.undo()).toBe(true);
  expect(
    current().assumptions!.find(({ id }) => id === deliveryDecisionId),
  ).toEqual(deliveryDecision);
  expect(current().disputes![0]?.status).toBe('accepted');
});

it('D1 refuses payment confirmation with missing proof and reads the restored proof from the sample', async () => {
  const { document } = await loadStoryLensScenario('dispute');
  const missingProof = structuredClone(document);
  const payment = directOrderStep(missingProof, 'pay');
  const original = payment.values.payment_proof_id;
  delete payment.values.payment_proof_id;
  // Missing required proof is an unsaved input; exercise the review guard without loading it.
  const draft = readStory(missingProof);
  expect(draft.projection.disputes?.[0]?.proof).toMatchObject([
    { proofField: 'payment_proof_id', status: 'missing' },
  ]);
  expect(() => executeOperator(missingProof, acceptProof)).toThrow(
    '请先补齐或核对有缺口的凭证',
  );
  expect(missingProof.disputes![0]?.status).toBe('pending_review');

  expect(original).toBe(paymentProof);
  payment.values.payment_proof_id = original!;
  const restored = readStory(missingProof);
  expect(restored.projection.disputes).toMatchObject([
    {
      status: 'pending_review',
      fieldTarget: {
        fieldName: 'paid_minor',
        targetStepRef: { storyId: directOrderId, stepId: 'pay' },
      },
      proof: [
        {
          proofField: 'payment_proof_id',
          value: paymentProof,
          status: 'supported',
        },
      ],
    },
  ]);
  const accepted = executeOperator(missingProof, acceptProof).document;
  expect(accepted.disputes![0]?.status).toBe('accepted');
  expect(accepted.stories).toEqual(document.stories);
});

it('D4 accepts computed payment proof, reopens on evidence change and restores the reviewed evidence on undo', async () => {
  const { document } = await loadStoryLensScenario('dispute');
  const dispute = document.disputes![0]!;
  const withDerivedProof = executeOperator(document, {
    operator: 'upsert_dispute_playbacks',
    input: {
      disputes: [
        {
          ...dispute,
          evidenceChain: [
            ...dispute.evidenceChain.map((proof) => ({
              ...proof,
              proofValue: paymentProof,
            })),
            {
              stepRef: dispute.fieldTarget!.targetStepRef,
              evidenceLabel: '货款支付回执',
              proofField: 'paid_minor',
              proofValue: 4500,
              explanation: '核对回执派生的实付金额。',
            },
          ],
        },
      ],
    },
  }).document;
  const story = readStory(withDerivedProof);
  expect(story.projection.disputes?.[0]?.proof).toMatchObject([
    {
      proofField: 'payment_proof_id',
      value: paymentProof,
      status: 'supported',
    },
    { proofField: 'paid_minor', value: 4500, status: 'supported' },
  ]);
  const session = createModelSession({ document: withDerivedProof });
  session.dispatch(acceptProof);
  const accepted = session.getDocument();
  expect(accepted.disputes?.[0]?.status).toBe('accepted');
  expect(accepted.stories).toEqual(withDerivedProof.stories);

  const payment = directOrderStep(accepted, 'pay');
  session.dispatch({
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          storyId: directOrderId,
          steps: {
            upsert: [
              {
                ...payment,
                values: {
                  ...payment.values,
                  payment_proof_id: 'different-receipt',
                },
              },
            ],
          },
        },
      ],
    },
  });
  expect(session.getDocument().disputes?.[0]?.status).toBe('pending_review');
  const changed = readStory(session.getDocument());
  expect(changed.projection.disputes?.[0]?.proof).toMatchObject([
    {
      proofField: 'payment_proof_id',
      value: 'different-receipt',
      proofValue: paymentProof,
      status: 'different',
    },
    { proofField: 'paid_minor', value: 4500, status: 'supported' },
  ]);
  expect(() => session.dispatch(acceptProof)).toThrow(
    '请先补齐或核对有缺口的凭证',
  );
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(accepted);
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(withDerivedProof);
  expect(session.redo()).toBe(true);
  expect(session.getDocument()).toEqual(accepted);
  session.dispatch({
    operator: 'review_dispute',
    input: { id: paymentDisputeId, status: 'pending_review' },
  });
  expect(session.getDocument()).toEqual({
    ...accepted,
    disputes: accepted.disputes?.map((item) =>
      item.id === paymentDisputeId
        ? { ...item, status: 'pending_review' }
        : item,
    ),
  });
});
