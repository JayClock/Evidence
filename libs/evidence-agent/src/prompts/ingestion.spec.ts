import { describe, expect, it } from 'vitest';

import {
  INGESTION_EXAMPLES,
  INGESTION_PROMPT,
  buildIngestionPrompt,
} from './ingestion.js';

describe('the extraction prompt', () => {
  it('reads contractual roles, their players and their domains in order', () => {
    const anchors = [
      '先找合约',
      '合约前的上下文',
      '提取上下文角色',
      '扮演者归并',
      '归入领域上下文',
      '成对读履约',
      '违约读成新履约',
    ];
    const positions = anchors.map((anchor) => INGESTION_PROMPT.indexOf(anchor));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((left, right) => left - right)).toEqual(
      positions,
    );
  });

  it('names the evidence kinds the compiler writes', () => {
    for (const kind of [
      'rfp',
      'proposal',
      'contract',
      'fulfillment_request',
      'fulfillment_confirmation',
      'other_evidence',
    ]) {
      expect(INGESTION_PROMPT).toContain(kind);
    }
  });

  it('asks for sourced facts and separates channel roles from the two signing roles', () => {
    expect(INGESTION_PROMPT).toContain('不臆造事实');
    expect(INGESTION_PROMPT).toContain('合约只绑定两个签约角色');
    expect(INGESTION_PROMPT).toContain('同一渠道内的 `role.party`');
    expect(INGESTION_PROMPT).toContain('不要补一个想象中的确认');
  });

  it('requires separate English business names and Chinese display labels for entities', () => {
    expect(INGESTION_PROMPT).toContain('`name` 填英文业务名');
    expect(INGESTION_PROMPT).toContain('`label` 填纯中文业务名');
    expect(INGESTION_PROMPT).toContain(
      '`label` 不得包含「角色」「当事人」「上下文」「标的物」',
    );
    expect(INGESTION_PROMPT).toContain(
      '`name` 不得包含「Role」「Party」「Context」「Thing」',
    );
    expect(INGESTION_PROMPT).toContain('"name": "Reader", "label": "读者"');
  });

  it('demonstrates a player owned by a domain and linked to a local role', () => {
    const example = JSON.parse(
      INGESTION_PROMPT.split('```json')[1]!.split('```')[0]!,
    );
    const user = example.participants.find(
      ({ id }: { id: string }) => id === 'party.user',
    );
    expect(example.contexts).toContainEqual(
      expect.objectContaining({
        id: user.contextRef,
        kind: 'domain',
        rootRefs: [user.id],
      }),
    );
    expect(example.roles).toContainEqual(
      expect.objectContaining({
        id: 'role.reader',
        contextRef: 'context.subscription',
        playedByParticipantRef: user.id,
      }),
    );
  });

  it('requires the sentence every element was read from', () => {
    expect(INGESTION_PROMPT).toContain('provenance.text');
    expect(INGESTION_PROMPT).toContain('原句');
  });
});

describe('the shipped readings', () => {
  it('cover a procurement contract and a subscription with compensation', () => {
    expect(INGESTION_EXAMPLES).toHaveLength(2);
    expect(INGESTION_EXAMPLES[0]?.input).toContain('企业级云服务采购协议');
    expect(INGESTION_EXAMPLES[1]?.input).toContain('断更');
  });
});

describe('building one request', () => {
  it('quotes the business text so the model reads it verbatim', () => {
    const { systemPrompt, userPrompt } = buildIngestionPrompt({
      text: '  甲方需在 5 个工作日内支付首期费用。  ',
      modelName: '云服务采购',
    });

    expect(systemPrompt).toBe(INGESTION_PROMPT);
    expect(userPrompt).toContain('模型名称：云服务采购');
    expect(userPrompt).toContain('甲方需在 5 个工作日内支付首期费用。');
    expect(userPrompt).not.toContain('  ');
  });

  it('omits the name line when the caller has no name yet', () => {
    const { userPrompt } = buildIngestionPrompt({ text: '读者订阅专栏。' });

    expect(userPrompt).not.toContain('模型名称');
    expect(userPrompt).toContain('读者订阅专栏。');
  });
});
