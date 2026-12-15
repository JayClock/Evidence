import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DomainModelDocument } from '@evidence/schema';
import { isEvidenceEntity } from '@evidence/schema';
import { createDomainGraph } from '@evidence/model-core';
import { executeOperator } from '@evidence/model-session';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { FulfillmentPairSection } from './FulfillmentPairSection';

const setup = (document: DomainModelDocument) => {
  const graph = createDomainGraph(document);
  const entity = graph.getEntity('9f790b4d-f91f-59f1-afa0-5408679f49dd');
  if (!isEvidenceEntity(entity)) throw new Error('Missing request fixture');
  render(<FulfillmentPairSection entity={entity} graph={graph} />);
  return within(screen.getByRole('region', { name: '履约结构' }));
};

describe('FulfillmentPairSection', () => {
  it('lists an evidence socket when it is the only declared result', () => {
    const document = createDesktopFixture();
    document.relationships = document.relationships.filter(
      ({ targetRef }) => targetRef !== '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    );
    document.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      id: '77c39b00-c635-5e6f-aa78-f8a9bedaa92d',
      key: 'role.receipt',
      name: 'Payment Confirmation',
      label: '到账确认',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.receipt',
      kind: 'references',
      label: '到账依据',
      sourceRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      targetRef: '77c39b00-c635-5e6f-aa78-f8a9bedaa92d',
    });
    const region = setup(document);
    expect(region.getByRole('listitem')).toHaveTextContent(
      '到账确认（凭证角色化）',
    );
    expect(region.queryByText('未声明对应完成凭证')).toBeNull();
  });

  it('separates missing rules from declared confirmation evidence', () => {
    const region = setup({ ...createDesktopFixture(), rules: [] });
    expect(region.getByText('未声明完成规则')).toBeVisible();
    expect(region.getByText('未声明违约规则')).toBeVisible();
    expect(region.queryByRole('list', { name: '处置约定' })).toBeNull();
    expect(
      region.getByText('6f95bdde-3c9e-530c-a110-0eb3b699638a'),
    ).toBeVisible();
    expect(region.queryByRole('button')).toBeNull();
  });

  it('lists the modeled compensation request and terminal handoff for this request', () => {
    const requestRef = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
    const compensation = executeOperator(createDesktopFixture(), {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        breachOutcomes: [
          {
            requestRef,
            condition: '未按期交付',
            outcome: {
              kind: 'remedy_pair',
              remedyRequest: {
                name: 'Refund Request',
                label: '请求退款',
                deadlineMeaning: '退款应在申请后三日内完成',
              },
              remedyConfirmation: { name: 'Refund Receipt', label: '退款确认' },
            },
          },
        ],
      },
    });
    const { document } = executeOperator(compensation.document, {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        breachOutcomes: [
          {
            requestRef,
            condition: '对交付有争议',
            outcome: {
              kind: 'terminal',
              terminalRemedyKind: 'arbitration',
              handoff: { name: 'Arbitration Referral', label: '争议移交凭证' },
            },
          },
        ],
      },
    });
    const outcomes = setup(document).getByRole('list', { name: '处置约定' });
    expect(within(outcomes).getByText('请求退款')).toBeVisible();
    expect(within(outcomes).getByText('仲裁（争议移交凭证）')).toBeVisible();
  });

  it('shows modeled completion and breach rules as read-only CEL', () => {
    const document = createDesktopFixture();
    document.rules.push({
      type: 'rule',
      id: 'rule.delivery-breach',
      kind: 'breach',
      trigger: {
        event: 'on_deadline',
        subjectRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      },
      label: '交付逾期',
      description: '请求超过约定的时间。',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      bindings: {
        request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
        now: { type: 'timestamp' },
      },
      expression: 'now > request.expired_at',
      resultType: 'bool',
    });
    const region = setup(document);
    const completion = region.getByRole('textbox', {
      name: '交付完成（Delivery Completion）的规则公式',
    });
    const breach = region.getByRole('textbox', {
      name: '交付逾期的规则公式',
    });
    expect(completion).toHaveTextContent(
      'confirmation.confirmed_at <= request.expired_at',
    );
    expect(breach).toHaveTextContent('now > request.expired_at');
    expect(breach).toHaveAttribute('aria-readonly', 'true');
    expect(region.queryByRole('combobox')).toBeNull();
  });

  it('shows the receipt-only rule that playback sends back for review', () => {
    const document = createDesktopFixture();
    const rule = document.rules[0]!;
    rule.bindings = {
      receipt: { ref: '6f95bdde-3c9e-530c-a110-0eb3b699638a' },
    };
    rule.expression = 'receipt != null';
    expect(
      setup(document).getByRole('textbox', { name: `${rule.label}的规则公式` }),
    ).toHaveTextContent(rule.expression);
  });
});
