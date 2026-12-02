import { describe, expect, it, vi } from 'vitest';
import {
  createStatelessCompleter,
  type EvidenceModelOptions,
  type StatelessCompleter,
} from '@evidence-poc/evidence-agent';
import { AI_NOT_CONFIGURED } from '@evidence-poc/desktop-contracts/aiConfig';

import { compileDraft, readDraft } from './ingestionIpc';

const BLUEPRINT = `| 阶段 | 业务凭证 | 凭证类型 | 当事人 |
| :--- | :--- | :--- | :--- |
| 签约 | 采购合同 | contract | 甲方代表, 乙方代表 |
| 履约 | 支付申请 | request | 甲方财务 |
| 履约 | 支付确认 | confirmation | 乙方财务 |`;

const REPLY = `\`\`\`json
{
  "modelName": "云服务采购",
  "contexts": [{ "id": "context.contract", "name": "Main Agreement", "label": "合约上下文", "kind": "contract", "rootRefs": ["contract.cloud"] }],
  "participants": [{ "id": "party.buyer", "name": "Buyer", "label": "买方", "kind": "party" }],
  "roles": [
    { "id": "role.buyer", "name": "Buyer", "label": "买方", "kind": "party", "contextRef": "context.contract" },
    { "id": "role.seller", "name": "Seller", "label": "卖方", "kind": "party", "contextRef": "context.contract" }
  ],
  "things": [],
  "evidences": [
    { "id": "contract.cloud", "name": "Cloud Procurement Agreement", "label": "云服务采购协议", "kind": "contract", "contextRef": "context.contract", "roleRefs": ["role.buyer", "role.seller"] }
  ],
  "fulfillmentPairs": [],
  "breachCompensations": [],
  "relationships": []
}
\`\`\``;

const CONTRACT = `甲乙双方签订《企业级云服务采购协议》。
因本协议产生的争议，提交深圳仲裁委员会仲裁。
甲方应在合同签订后 5 个工作日内支付首期技术服务费，并上传银行转账凭证。
乙方应在收到款项后 2 个工作日内开通企业账号权限，并出具开通确认函。
会员等级按累计成长值计算，成长值每满 1000 点晋升一级。`;

describe('reading a draft', () => {
  it('reads a contract by its clauses without asking a model', async () => {
    const complete = vi.fn<StatelessCompleter['complete']>();

    const result = await readDraft(
      { kind: 'contract', content: CONTRACT, modelName: '云服务采购' },
      { complete, reset: vi.fn() },
    );

    expect(result.success).toBe(true);
    expect(complete).not.toHaveBeenCalled();

    if (!result.success) {
      return;
    }

    expect(result.reader).toBe('contract');
    expect(
      result.annotations?.map((annotation) => annotation.category),
    ).toContain('boilerplate');
    expect(result.draft.things.map(({ label }) => label)).not.toContain(
      '会员等级计算器',
    );
    expect(
      result.draft.evidences.some((evidence) =>
        evidence.label.includes('仲裁'),
      ),
    ).toBe(false);
  });

  it('reads a blueprint table without asking a model', async () => {
    const complete = vi.fn<StatelessCompleter['complete']>();

    const result = await readDraft(
      { kind: 'blueprint', content: BLUEPRINT, modelName: '采购' },
      { complete, reset: vi.fn() },
    );

    expect(result.success).toBe(true);
    expect(complete).not.toHaveBeenCalled();

    if (!result.success) {
      return;
    }

    expect(result.reader).toBe('blueprint');
    expect(result.draft.evidences.length).toBeGreaterThan(0);
  });

  it('prefers the model when one is configured', async () => {
    const complete = vi.fn(async () => REPLY);
    const result = await readDraft(
      { kind: 'text', content: '合同条款' },
      { complete, reset: vi.fn() },
    );

    expect(result.success).toBe(true);
    expect(complete).toHaveBeenCalledWith({
      systemPrompt: expect.stringContaining('把业务叙述读成履约草稿'),
      userPrompt: expect.stringContaining('合同条款'),
      signal: expect.any(AbortSignal),
    });

    if (!result.success) {
      return;
    }

    expect(result.reader).toBe('text-model');
    expect(result.draft.modelName).toBe('云服务采购');
  });

  it('falls back to the built-in vocabulary when the model answers nonsense', async () => {
    const result = await readDraft(
      {
        kind: 'text',
        content: '甲乙双方签订《采购协议》后，甲方需在 5 个工作日内支付货款。',
      },
      { complete: async () => '抱歉，我读不出来。', reset: vi.fn() },
    );

    expect(result.success).toBe(true);

    if (!result.success) {
      return;
    }

    expect(result.reader).toBe('text-rules');
    expect(result.issues[0]).toContain('模型返回的内容无法读成草稿');
    expect(result.issues[0]).toContain('已改用本地读法');
  });

  it('falls back when Pi has no configured model', async () => {
    const completer = createStatelessCompleter({
      getModelOptions: async () => {
        throw new Error(`${AI_NOT_CONFIGURED}: 请先在 Pi 中配置可用模型。`);
      },
    });
    const result = await readDraft(
      { kind: 'text', content: '合同条款' },
      completer,
    );

    expect(result).toMatchObject({ success: true, reader: 'text-rules' });
    expect(result.issues[0]).toContain(AI_NOT_CONFIGURED);
    expect(result.issues[0]).toContain('已改用本地读法');
  });

  it('falls back at the deadline when the model transport is still pending', async () => {
    const input = {
      kind: 'text',
      content: '甲乙双方签订《采购协议》后，甲方需在 5 个工作日内支付货款。',
    } as const;
    const rules = await readDraft(input);
    const completeSimple = vi.fn(
      () =>
        new Promise(() => {
          // The transport stays pending after the deadline.
        }),
    );
    const modelRuntime = {
      completeSimple,
    } as unknown as EvidenceModelOptions['modelRuntime'];
    const model = { provider: 'test', id: 'model' } as EvidenceModelOptions['model'];
    const completer = createStatelessCompleter({ modelRuntime, model });

    const result = await readDraft(input, completer, 10);

    expect(completeSimple).toHaveBeenCalledWith(
      model,
      expect.anything(),
      expect.objectContaining({
        signal: expect.objectContaining({ aborted: true }),
      }),
    );
    expect(result).toEqual({
      ...rules,
      issues: ['模型读取失败（读取超时），已改用本地读法。', ...rules.issues],
    });
  });

  it('fails loudly when a blueprint table has no usable row', async () => {
    const result = await readDraft({ kind: 'blueprint', content: '| foo |' });

    expect(result.success).toBe(false);
  });
});

describe('compiling a reviewed draft', () => {
  const store = () => ({
    createFromDocument: vi.fn(async () => ({
      success: true as const,
      project: {
        rootPath: '/models/ingested',
        modelDirectory: '/models/ingested/.evidence/model',
        name: '云服务采购',
        modelId: 'cloud',
        modelVersion: '0.1.0',
        entityCount: 1,
        relationshipCount: 0,
        ruleCount: 0,
        lastOpenedAt: '2026-01-01T00:00:00.000Z',
      },
      document: {
        manifest: {},
        entities: [],
        relationships: [],
        rules: [],
      } as never,
    })),
  });

  it('writes the compiled document and returns the canvas slots', async () => {
    const draft = await readDraft({ kind: 'blueprint', content: BLUEPRINT });

    if (!draft.success) {
      throw new Error(draft.error);
    }

    const target = store();
    const outcome = await compileDraft(
      {
        draft: draft.draft,
        targetPath: '/models/ingested',
        name: '采购蓝图',
      },
      target,
    );

    expect(outcome.success).toBe(true);
    expect(target.createFromDocument).toHaveBeenCalledTimes(1);

    if (!outcome.success) {
      return;
    }

    expect(outcome.project.rootPath).toBe('/models/ingested');
    expect(Object.keys(outcome.layout).length).toBeGreaterThan(0);
  });

  it('reuses the name the caller typed, not the reader’s guess', async () => {
    const draft = await readDraft({ kind: 'blueprint', content: BLUEPRINT });

    if (!draft.success) {
      throw new Error(draft.error);
    }

    const target = store();
    const outcome = await compileDraft(
      {
        draft: draft.draft,
        targetPath: '/models/x',
        name: '我起的名字',
      },
      target,
    );

    expect(outcome.success ? outcome.document.manifest.name : undefined).toBe(
      '我起的名字',
    );
  });

  it('returns the model finding before saving a self-confirmed request', async () => {
    const parsed = await readDraft({ kind: 'blueprint', content: BLUEPRINT });
    if (!parsed.success) throw new Error(parsed.error);
    const pair = parsed.draft.fulfillmentPairs[0];
    const confirmation = parsed.draft.evidences.find(
      (item) => item.id === pair?.confirmationRef,
    );
    const request = parsed.draft.evidences.find(
      (item) => item.id === pair?.requestRef,
    );
    if (!confirmation || !request?.responsibleRoleRef)
      throw new Error('Missing fulfillment pair');
    confirmation.responsibleRoleRef = request.responsibleRoleRef;
    const target = store();
    const outcome = await compileDraft(
      { draft: parsed.draft, targetPath: '/models/ingested', name: '采购蓝图' },
      target,
    );
    expect(outcome.success).toBe(false);
    expect(outcome.issues).toContainEqual(
      expect.stringContaining('relationship.fulfillment.sameResponsibleRole'),
    );
    expect(target.createFromDocument).not.toHaveBeenCalled();
  });

  it('refuses to write an empty model and says why', async () => {
    const target = store();
    const outcome = await compileDraft(
      {
        draft: {
          modelName: '空草稿',
          source: 'unknown',
          contexts: [],
          participants: [],
          roles: [],
          things: [],
          evidences: [],
          fulfillmentPairs: [],
          breachCompensations: [],
          relationships: [],
        },
        targetPath: '/models/empty',
        name: '空草稿',
      },
      target,
    );

    expect(outcome.success).toBe(false);
    expect(outcome.success ? '' : outcome.error).toContain(
      '没有读到可以落地的业务对象',
    );
    expect(target.createFromDocument).not.toHaveBeenCalled();
  });

  it('reports a refused write without pretending the model exists', async () => {
    const draft = await readDraft({ kind: 'blueprint', content: BLUEPRINT });

    if (!draft.success) {
      throw new Error(draft.error);
    }

    const outcome = await compileDraft(
      {
        draft: draft.draft,
        targetPath: '/models/ingested',
        name: '采购蓝图',
      },
      {
        createFromDocument: async () => ({
          success: false,
          error: '目标目录已有模型。',
        }),
      },
    );

    expect(outcome.success).toBe(false);
    expect(outcome.success ? '' : outcome.error).toBe('目标目录已有模型。');
  });
});
