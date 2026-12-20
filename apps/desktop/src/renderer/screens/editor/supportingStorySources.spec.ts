import { createDomainGraph, projectModelStories } from '@evidence/model-core';
import { supportingStorySources } from '@evidence/desktop-feature-story';
import { describe, expect, it } from 'vitest';
import { loadStoryLensScenario } from '../../../../tests/fixtures/storyLensCutover';

const procurementSources = async () => {
  const { document } = await loadStoryLensScenario('normal');
  return { document, flows: projectModelStories(document).flows };
};

describe('supporting story sources', () => {
  it('keeps modeled field bindings and explicit candidates distinct across both procurement stories', async () => {
    const { document, flows } = await procurementSources();
    const sources = supportingStorySources(createDomainGraph(document), flows);
    for (const [service, credential, field, step, number, candidate] of [
      ['快捷支付渠道', '支付凭证', 'payment_proof_id', 'pay', 3, true],
      ['仓储履约服务', '发货单', 'dispatch_note_id', 'deliver', 5, true],
      ['税务开票服务', '电子发票', 'invoice_number', 'issued', 7, false],
    ] as const) {
      const targets = sources
        .find(({ label }) => label === service)
        ?.credentials.find(({ label }) => label === credential)?.targets;
      const matches = targets?.filter(({ fieldName }) => fieldName === field);
      expect(matches).toHaveLength(2);
      expect(matches).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            flowId: 'direct-order',
            stepRef: 'direct-order#' + step,
            label: expect.stringContaining('第 ' + number + ' 步'),
            candidate,
          }),
          expect.objectContaining({
            flowId: 'order-from-quotation',
            stepRef: 'order-from-quotation#' + step,
            candidate,
          }),
        ]),
      );
      expect(
        targets?.some(
          ({ fieldName }) => fieldName === 'id' || fieldName === 'tax_minor',
        ),
      ).toBe(false);
    }
  });

  it('retains evidenced credentials as read-only when there are no authored targets', async () => {
    const { document, flows } = await procurementSources();
    const readOnly = flows.map((flow) => ({
      ...flow,
      source: 'structural' as const,
    }));
    const sources = supportingStorySources(
      createDomainGraph(document),
      readOnly,
    );
    expect(
      sources.flatMap(({ credentials }) =>
        credentials.map(({ label }) => label),
      ),
    ).toEqual(expect.arrayContaining(['支付凭证', '发货单', '电子发票']));
    expect(
      sources.flatMap(({ credentials }) =>
        credentials.flatMap(({ targets }) => targets),
      ),
    ).toEqual([]);
  });

  it('does not infer a payment source from field names after removing the provider relationship', async () => {
    const { document, flows } = await procurementSources();
    document.relationships = document.relationships.filter(
      ({ id }) => id !== 'relation.role.express-payment-role.payment-proof',
    );
    const sources = supportingStorySources(createDomainGraph(document), flows);
    expect(sources.some(({ label }) => label === '快捷支付渠道')).toBe(false);
  });
});
