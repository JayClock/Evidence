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
import { modelHealthFindings, repairIntent } from './modelHealthFindings';

it('translates route, rule and sample blockers into actionable business findings', () => {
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
  const args = {
    graph,
    validation: { valid: true, issues: [] },
    sensorIssues: [],
    sync: null,
    acceptance: null,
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
                  kind: 'missing_required_input' as const,
                  category: 'example' as const,
                  message: '',
                  fieldName: 'requested_minor_units',
                },
                {
                  ...gapBase,
                  kind: 'missing_required_observation' as const,
                  category: 'example' as const,
                  message: '',
                  fieldName: 'receipt_number',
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
        label: expect.stringContaining('缺少必填的模拟服务输出'),
        repair: 'example',
      }),
      expect.objectContaining({
        label: expect.stringContaining('示例单据缺少必填值'),
        repair: 'example',
      }),
    ]),
  );
});

it('keeps inquiries read-only and scopes bulk repairs to the whole model', () => {
  const issue = {
    id: 'rule',
    label: '核对交付日期',
    blocking: true,
    repair: 'inquiry' as const,
    entityId: 'order',
    ruleId: 'due',
    routeIds: ['submit'],
  };
  expect(repairIntent([])).toBeUndefined();
  expect(repairIntent([issue])).toMatchObject({
    focus: { kind: 'entities', nodeIds: ['order'] },
    readOnly: true,
    prompt: expect.stringContaining('路由 submit。规则 ID due'),
  });
  const bulk = repairIntent([issue, { ...issue, label: '补齐示例' }], true);
  expect(bulk).toMatchObject({
    focus: { kind: 'canvas' },
    sketch: false,
    prompt: expect.stringContaining('补齐示例'),
  });
  expect(bulk).not.toHaveProperty('readOnly');
});
