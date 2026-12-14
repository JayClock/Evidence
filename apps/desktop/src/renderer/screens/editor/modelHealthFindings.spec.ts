import { expect, it } from 'vitest';
import { createDomainGraph } from '@evidence/model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  liveDeliveryPreview,
  reviewNetwork,
  reviewNetworkEdge,
  reviewRoute,
  candidateRoute,
} from '@evidence/desktop-testing/liveDelivery';
import { modelHealthFindings } from './modelHealthFindings';

it('translates route, rule, hardening and sample blockers into actionable business findings', () => {
  const document = createProcurementModel();
  const story = createPaymentStory();
  document.stories.push(story);
  const graph = createDomainGraph(document);
  const [, step] = story.steps;
  const preview = liveDeliveryPreview();
  const upstream = candidateRoute(
    reviewRoute('entry', 'read', { path: '/purchase' }),
    false,
    false,
  );
  const cut = candidateRoute(
    reviewRoute('cut', 'request', { path: '/purchase/payment' }),
    false,
    false,
  );
  const outcome = candidateRoute(
    reviewRoute('outcome', 'confirm', {
      path: '/purchase/payment/confirmation',
      entityLabel: '付款确认',
    }),
    false,
    true,
  );
  const network = {
    ...reviewNetwork([upstream, cut, outcome]),
    prunedEdges: [
      reviewNetworkEdge(upstream.id, cut.id, 'ev:request', 'POST'),
      {
        ...reviewNetworkEdge(cut.id, outcome.id, 'ev:confirm'),
        brokenByOverlay: true,
      },
    ],
  };
  const gapBase = {
    storyId: story.id,
    stepId: step!.id,
    stepSequence: 2,
    entityId: step!.workObjectRef,
  };
  const job = {
    storyId: story.id,
    stepId: step!.id,
    baseRevision: 'sha256:rev',
  };
  const args = {
    graph,
    validation: { valid: true, issues: [] },
    sensorIssues: [],
    sync: null,
    acceptance: null,
    active: job,
    failures: new Map(),
    analysis: {
      ...preview,
      preview: { ...preview.preview, network },
      issues: [
        {
          issueId: 'rule',
          severity: 'block',
          source: 'audit_api',
          code: 'cel.unknownAttribute',
          message: 'unknown attribute',
          targetNodeId: document.rules[0]!.id,
        } as const,
      ],
      storyReadiness: [
        {
          storyId: story.id,
          compiledPrefixLength: 1,
          modelingReadyPrefixLength: 1,
          totalSteps: 3,
          fullyReady: false,
          steps: [
            {
              stepId: step!.id,
              stepSequence: 2,
              status: 'frontier' as const,
              ownGaps: [
                {
                  ...gapBase,
                  kind: 'delivery_hardening' as const,
                  category: 'hardening' as const,
                  message: '',
                },
                {
                  ...gapBase,
                  kind: 'missing_required_input' as const,
                  category: 'example' as const,
                  message: '',
                  fieldName: 'requested_minor_units',
                },
              ],
            },
          ],
        },
      ],
    },
  };
  const items = modelHealthFindings(args).filter(({ blocking }) => blocking);
  expect(items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        label: expect.stringContaining('路由「/purchase/payment」'),
        routeIds: [cut.id, upstream.id],
      }),
      expect.objectContaining({
        label: expect.stringContaining(document.rules[0]!.label),
        repair: 'rule',
      }),
      expect.objectContaining({
        label: expect.stringContaining('后台运行中'),
        repair: undefined,
      }),
      expect.objectContaining({
        label: expect.stringContaining('示例单据缺少必填值'),
        repair: 'example',
      }),
    ]),
  );
  expect(
    modelHealthFindings({
      ...args,
      active: undefined,
      failures: new Map([
        [story.id, { job, reason: 'rule.deposit: missing counterexample' }],
      ]),
    }),
  ).toContainEqual(
    expect.objectContaining({
      label: expect.stringContaining(
        '交付校验失败：rule.deposit: missing counterexample（可重试）',
      ),
      repair: 'retry',
    }),
  );
});
