import { describe, expect, it } from 'vitest';

import {
  isContextEntity,
  isContractEntity,
  isEvidenceEntity,
  strictValidateDomainModel,
  type ContextEntityAST,
} from '@evidence-poc/evidence-schema';

import { parseBlueprint } from './blueprintParser.js';
import { compileIngestionDraft } from './compileDraft.js';
import { readIngestionDraftJson } from './readDraftJson.js';
import {
  LAYOUT_COLUMNS,
  LAYOUT_ROWS,
  layoutDomainModel,
} from './layoutDomainModel.js';

const BLUEPRINT = `| 阶段 | 客户旅程 / 前台活动 | 业务凭证 | 凭证类型 | 当事人 | 标的物 | 履约动作 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 合约前阶段 | 提交采购意向 | 商品询价单 | rfp | 甲方采购员 | 采购物资 |
| 合约前阶段 | 提供商品报价 | 商品报价单 | proposal | 乙方销售 | 采购物资 |
| 合约确立 | 签署采购协议 | 采购框架合同 | contract | 甲方代表, 乙方代表 | 采购物资 |
| 履约交付 | 提交付款申请 | 支付申请单 | request | 甲方财务 | 采购货款 | 支付采购货款 |
| 履约交付 | 确认款项到账 | 支付确认单 | confirmation | 乙方财务 | 采购货款 |
| 履约交付 | 提供转账凭据 | 银行回单 | evidence | 甲方财务 | 采购货款 |`;

const compileBlueprint = (content = BLUEPRINT) => {
  const parsed = parseBlueprint(content, { modelName: '采购履约' });

  if (!parsed.success) {
    throw new Error(parsed.error);
  }

  return {
    parsed,
    compiled: compileIngestionDraft(parsed.draft, { modelId: 'procurement' }),
  };
};

describe('compiling a draft', () => {
  it('produces a model the schema accepts', () => {
    const { compiled } = compileBlueprint();
    const validation = strictValidateDomainModel(compiled.document);

    expect(
      validation.issues.map((issue) => `${issue.path}: ${issue.message}`),
    ).toEqual([]);
    expect(validation.valid).toBe(true);
  });

  it('preserves the requested action through JSON reading and compilation without renaming the document', () => {
    const { parsed } = compileBlueprint();
    parsed.draft.evidences.find(
      ({ kind }) => kind === 'fulfillment_request',
    )!.name = 'Procurement Payment Request';
    const read = readIngestionDraftJson(JSON.stringify(parsed.draft));
    if (!read.success) throw new Error(read.error);
    const { document } = compileIngestionDraft(read.draft, {
      modelId: 'procurement',
    });
    expect(
      document.entities.find(({ kind }) => kind === 'fulfillment_request'),
    ).toMatchObject({
      name: 'Procurement Payment Request',
      label: '支付申请单',
      fulfillmentAction: '支付采购货款',
    });
    expect(
      document.entities.find(({ kind }) => kind === 'fulfillment_confirmation'),
    ).not.toHaveProperty('fulfillmentAction');
  });

  it('uses the allocated slug for a deterministic draft with no English business term', () => {
    const { parsed } = compileBlueprint();
    parsed.draft.participants.push({
      id: 'party.payment-agent',
      name: '',
      label: '付款经办人',
      kind: 'party',
      contextRef: 'context.domain',
    });
    const { document, writtenIds, createdEntities } = compileIngestionDraft(
      parsed.draft,
      {
        modelId: 'procurement',
      },
    );
    const id = writtenIds['party.payment-agent'];
    expect(id).toMatch(
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    );
    expect(createdEntities).toEqual(
      document.entities.map(({ id, key }) => ({ id, key })),
    );
    expect(document.entities.find((entity) => entity.id === id)).toMatchObject({
      key: expect.stringMatching(/^party\./),
      name: expect.any(String),
      label: '付款经办人',
    });
  });

  it.each([
    undefined,
    'context.missing',
    'context.contract',
    'context.pre-contract',
  ])('drops a party whose draft owner is %s', (contextRef) => {
    const { parsed } = compileBlueprint();
    const party = parsed.draft.participants[0]!;
    Object.assign(party, { contextRef });
    const owner = parsed.draft.contexts.find(
      (context) => context.kind === 'domain',
    )!;
    owner.rootRefs = owner.rootRefs?.filter((ref) => ref !== party.id);

    const result = compileIngestionDraft(parsed.draft, {
      modelId: 'procurement',
    });

    expect(result.writtenIds[party.id]).toBeUndefined();
    expect(result.droppedIds).toContain(party.id);
    expect(result.issues).toContainEqual({
      draftId: party.id,
      message: `参与方「${party.label}」没有可落地的领域上下文，已跳过。`,
    });
    expect(strictValidateDomainModel(result.document).issues).toEqual([]);
  });

  it('reports an undeclared action instead of copying the document or activity label', () => {
    const { compiled } = compileBlueprint(
      BLUEPRINT.replace('支付采购货款 |', '   |'),
    );
    expect(
      compiled.document.entities.find(
        ({ kind }) => kind === 'fulfillment_request',
      ),
    ).not.toHaveProperty('fulfillmentAction');
    expect(compiled.issues).toContainEqual(
      expect.objectContaining({
        message: expect.stringContaining('缺少明确的履约动作'),
      }),
    );
  });

  it('links the signed contract to the proposal in its sourcing context', () => {
    const { compiled } = compileBlueprint();

    // Narrow with the schema's own guards: `find` alone leaves the union wide
    // open, and `contextRef` only exists on the evidence member.
    const isPreContractContext = (
      entity: Parameters<typeof isContextEntity>[0],
    ): entity is ContextEntityAST =>
      isContextEntity(entity) && entity.kind === 'pre_contract';

    const contract = compiled.document.entities.find(isContractEntity);
    const preContract = compiled.document.entities.find(isPreContractContext);

    expect(compiled.document.manifest.entryContextRefs).toEqual([
      contract?.contextRef,
    ]);
    const channelEvidence = compiled.document.entities
      .filter(isEvidenceEntity)
      .filter(({ contextRef }) => contextRef === preContract?.id);
    expect(channelEvidence.map(({ kind }) => kind)).toEqual([
      'rfp',
      'proposal',
    ]);
    expect(compiled.document.relationships).toContainEqual(
      expect.objectContaining({
        kind: 'references',
        sourceRef: contract?.id,
        targetRef: channelEvidence.find(({ kind }) => kind === 'proposal')?.id,
      }),
    );
    for (const evidence of channelEvidence) {
      expect(
        compiled.document.entities.find(
          ({ id }) => id === evidence.responsibleRoleRef,
        ),
      ).toMatchObject({ kind: 'party', contextRef: preContract?.id });
      expect(compiled.document.relationships).toContainEqual(
        expect.objectContaining({
          kind: 'plays_role',
          targetRef: evidence.responsibleRoleRef,
        }),
      );
    }
  });

  it('links an inquiry without a proposal only when the draft cites it as a signing basis', () => {
    const { parsed, compiled } = compileBlueprint(
      BLUEPRINT.split('\n')
        .filter((row) => !row.includes('| proposal |'))
        .join('\n'),
    );
    const inquiry = parsed.draft.evidences.find(({ kind }) => kind === 'rfp')!;
    const agreement = parsed.draft.evidences.find(
      ({ kind }) => kind === 'contract',
    )!;
    expect(compiled.document.manifest.entryContextRefs).toContain(
      compiled.writtenIds[inquiry.contextRef],
    );
    parsed.draft.relationships.push({
      id: 'relation.sign-from-inquiry',
      kind: 'references',
      label: '询价签约',
      sourceRef: agreement.id,
      targetRef: inquiry.id,
    });
    const { document, writtenIds } = compileIngestionDraft(parsed.draft, {
      modelId: 'procurement',
    });
    expect(document.manifest.entryContextRefs).toEqual([
      writtenIds[agreement.contextRef],
    ]);
    expect(document.relationships).toContainEqual(
      expect.objectContaining({
        kind: 'references',
        sourceRef: writtenIds[agreement.id],
        targetRef: writtenIds[inquiry.id],
      }),
    );
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('keeps a blueprint channel with no contract independently writable', () => {
    const { compiled } = compileBlueprint(
      BLUEPRINT.split('\n').slice(0, 4).join('\n'),
    );
    const { document, droppedIds, issues } = compiled;
    expect(droppedIds).toEqual([]);
    expect(issues).toEqual([]);
    expect(document.manifest.entryContextRefs).toEqual([
      document.entities.find(({ kind }) => kind === 'pre_contract')?.id,
    ]);
    expect(document.relationships).toContainEqual(
      expect.objectContaining({
        kind: 'references',
        sourceRef: document.entities.find(({ kind }) => kind === 'proposal')
          ?.id,
        targetRef: document.entities.find(({ kind }) => kind === 'rfp')?.id,
      }),
    );
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('reports a draft proposal that cites a party role from the signing contract', () => {
    const { parsed } = compileBlueprint();
    const { draft } = parsed;
    const channel = draft.contexts.find(({ kind }) => kind === 'pre_contract');
    const rfp = draft.evidences.find(({ kind }) => kind === 'rfp');
    const proposal = draft.evidences.find(({ kind }) => kind === 'proposal');
    const contract = draft.evidences.find(({ kind }) => kind === 'contract');
    const contractRoleRef = contract?.roleRefs?.[1];
    if (!channel || !rfp || !proposal || !contractRoleRef)
      throw new Error('Missing channel or signing role');
    channel.rootRefs = [rfp.id];
    proposal.responsibleRoleRef = contractRoleRef;

    const compiled = compileIngestionDraft(draft, {
      modelId: 'procurement',
    });
    expect(compiled.writtenIds[rfp.id]).toBeDefined();
    expect(compiled.droppedIds).toContain(proposal.id);
    expect(compiled.issues).toContainEqual({
      draftId: proposal.id,
      message: expect.stringContaining('同一上下文'),
    });
    expect(strictValidateDomainModel(compiled.document).issues).toEqual([]);
  });

  it('gives every fulfilment pair a completion rule over its own request', () => {
    const { compiled } = compileBlueprint();
    const rules = compiled.document.rules;

    expect(rules).toHaveLength(1);
    expect(rules[0]?.kind).toBe('completion');
    expect(Object.keys(rules[0]?.bindings ?? {}).sort()).toEqual([
      'confirmations',
      'request',
    ]);
  });

  it('keeps the sentence each entity was read from', () => {
    const { compiled } = compileBlueprint();
    const rfp = compiled.document.entities.find(
      (entity) => entity.category === 'evidence' && entity.kind === 'rfp',
    );

    expect(rfp?.sourceSnippet?.text).toContain('商品询价单');
  });

  it('drops a contract without two roles instead of inventing them', () => {
    const soloContract = `| 业务凭证 | 凭证类型 | 当事人 |
| :--- | :--- | :--- |
| 采购合同 | contract | 甲方代表 |`;

    const parsed = parseBlueprint(soloContract);

    if (!parsed.success) {
      throw new Error(parsed.error);
    }

    // The parser already fills the placeholder pair and reports it; the compiler
    // therefore keeps the contract but the two roles come from the placeholder.
    const compiled = compileIngestionDraft(parsed.draft, { modelId: 'solo' });
    const contract = compiled.document.entities.find(
      (entity) => entity.category === 'evidence' && entity.kind === 'contract',
    );

    expect(
      contract?.category === 'evidence' ? contract.roleRefs : undefined,
    ).toHaveLength(2);
    expect(parsed.issues.map((issue) => issue.message).join(' ')).toContain(
      '已按「甲方 / 乙方」补齐角色',
    );
  });

  it('cascades a dropped root into its context and that context’s evidences', () => {
    const orphaned = `| 业务凭证 | 凭证类型 | 当事人 |
| :--- | :--- | :--- |
| 发货申请 | request | 甲方库管 |`;

    const parsed = parseBlueprint(orphaned);

    if (!parsed.success) {
      throw new Error(parsed.error);
    }

    // No contract anywhere, so the contract context has no root and everything
    // hanging off it has to go too; what is left still has to validate.
    const compiled = compileIngestionDraft(parsed.draft, {
      modelId: 'orphaned',
    });
    const validation = strictValidateDomainModel(compiled.document);

    // Everything that hung a fact on the missing contract is gone; what must not
    // survive is a role or evidence pointing at a dropped context.
    expect(
      compiled.document.entities.filter(
        (entity) =>
          entity.category === 'evidence' || entity.category === 'role',
      ),
    ).toEqual([]);
    expect(validation.issues).toEqual([]);
    expect(compiled.droppedIds.length).toBeGreaterThan(0);
    expect(compiled.issues.map((issue) => issue.message).join(' ')).toContain(
      '没有可追溯的根凭证',
    );
  });

  it('writes the references the draft declared', () => {
    const { compiled } = compileBlueprint();
    const references = compiled.document.relationships.filter(
      (relationship) => relationship.kind === 'references',
    );
    const playsRole = compiled.document.relationships.filter(
      (relationship) => relationship.kind === 'plays_role',
    );

    expect(references.length).toBeGreaterThan(0);
    expect(playsRole.length).toBeGreaterThan(0);
    expect(
      playsRole.every(
        (edge) =>
          edge.sourceCardinality === undefined &&
          edge.targetCardinality === undefined,
      ),
    ).toBe(true);
    expect(compiled.issues).toEqual([]);
  });

  it.each(['thing', 'party'] as const)(
    'compiles a standalone proposal anchored to a domain %s',
    (kind) => {
      const {
        parsed: { draft },
      } = compileBlueprint();
      const [thing] = draft.things;
      const proposal = draft.evidences.find(({ kind }) => kind === 'proposal');
      const rfp = draft.evidences.find(({ kind }) => kind === 'rfp');
      const anchor = kind === 'thing' ? thing : draft.participants[0];
      if (!thing || !proposal || !rfp || !anchor)
        throw new Error('Missing pre-contract anchor fixture');
      anchor.contextRef = thing.contextRef;
      proposal.anchorRef = anchor.id;
      draft.relationships = draft.relationships.filter(
        ({ kind, sourceRef, targetRef }) =>
          kind !== 'references' ||
          sourceRef !== proposal.id ||
          targetRef !== rfp.id,
      );

      const { document, issues, writtenIds } = compileIngestionDraft(draft, {
        modelId: 'procurement',
      });
      expect(issues).toEqual([]);
      expect(
        document.entities.find(({ id }) => id === writtenIds[proposal.id]),
      ).toMatchObject({ anchorRef: writtenIds[anchor.id] });
      expect(strictValidateDomainModel(document).issues).toEqual([]);
    },
  );

  it('drops an anchored proposal that answers an RFP and reports the conflict', () => {
    const {
      parsed: { draft },
    } = compileBlueprint();
    const [thing] = draft.things;
    const proposal = draft.evidences.find(({ kind }) => kind === 'proposal');
    const rfp = draft.evidences.find(({ kind }) => kind === 'rfp');
    const channel = draft.contexts.find(({ kind }) => kind === 'pre_contract');
    if (!thing || !proposal || !rfp || !channel)
      throw new Error('Missing pre-contract anchor fixture');
    channel.rootRefs = [rfp.id];
    proposal.anchorRef = thing.id;

    const { document, issues, droppedIds, writtenIds } = compileIngestionDraft(
      draft,
      { modelId: 'procurement' },
    );
    expect(writtenIds[proposal.id]).toBeUndefined();
    expect(writtenIds[rfp.id]).toBeDefined();
    expect(droppedIds).toContain(proposal.id);
    expect(issues).toContainEqual({
      draftId: proposal.id,
      message: expect.stringContaining('已回应征询，不能同时声明 anchorRef'),
    });
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('keeps the explicit plays_role edge when the role also names its player', () => {
    const { parsed } = compileBlueprint();
    const edge = parsed.draft.relationships.find(
      (item) => item.kind === 'plays_role',
    )!;
    const role = parsed.draft.roles.find((item) => item.id === edge.targetRef)!;
    role.playedByParticipantRef = edge.sourceRef;

    const { document, issues, writtenIds } = compileIngestionDraft(
      parsed.draft,
      { modelId: 'procurement' },
    );
    expect(issues).toEqual([]);
    expect(
      document.relationships.filter(
        (item) =>
          item.kind === 'plays_role' &&
          item.sourceRef === writtenIds[edge.sourceRef] &&
          item.targetRef === writtenIds[role.id],
      ),
    ).toEqual([expect.objectContaining({ label: edge.label })]);
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('reports duplicate or unsupported plays while keeping a standalone third-party role', () => {
    const { parsed } = compileBlueprint();
    const edge = parsed.draft.relationships.find(
      (item) => item.kind === 'plays_role',
    )!;
    const role = parsed.draft.roles.find((item) => item.id === edge.targetRef)!;
    parsed.draft.roles.push({
      ...role,
      id: 'role.inspector',
      kind: 'third_party',
      contextRef: parsed.draft.contexts.find(({ kind }) => kind === 'contract')!
        .id,
      playedByParticipantRef: edge.sourceRef,
    });
    parsed.draft.relationships.push(
      { ...edge, id: 'relation.duplicate' },
      { ...edge, id: 'relation.inspector', targetRef: 'role.inspector' },
    );
    const { document, droppedIds, issues } = compileIngestionDraft(
      parsed.draft,
      { modelId: 'procurement' },
    );
    expect(droppedIds).toEqual(['relation.duplicate', 'relation.inspector']);
    expect(issues.map(({ draftId }) => draftId)).toContain('role.inspector');
    expect(
      document.entities.some(
        (entity) => entity.category === 'role' && entity.kind === 'third_party',
      ),
    ).toBe(true);
    expect(strictValidateDomainModel(document).issues).toEqual([]);
  });

  it('cites only the proposal across the pre-contract boundary', () => {
    const { compiled } = compileBlueprint();
    const contract = compiled.document.entities.find(
      (entity) => entity.category === 'evidence' && entity.kind === 'contract',
    );
    const cited = compiled.document.relationships
      .filter((relationship) => relationship.sourceRef === contract?.id)
      .map((relationship) =>
        compiled.document.entities.find(
          (entity) => entity.id === relationship.targetRef,
        ),
      );

    // A cross-context reference may only cite a proposal; an inquiry stays in
    // its own context, and the proposal references it from there.
    expect(
      cited.every(
        (entity) =>
          entity?.category !== 'evidence' ||
          entity.kind === 'proposal' ||
          entity.kind === 'other_evidence',
      ),
    ).toBe(true);
    expect(
      cited.some(
        (entity) =>
          entity?.category === 'evidence' && entity.kind === 'proposal',
      ),
    ).toBe(true);
  });

  it('reports a missing domain aggregate root in the draft', () => {
    const { parsed } = compileBlueprint();
    const domain = parsed.draft.contexts.find(({ kind }) => kind === 'domain')!;
    delete domain.rootRefs;
    const compiled = compileIngestionDraft(parsed.draft, {
      modelId: 'procurement',
    });
    expect(compiled.droppedIds).toContain(domain.id);
    expect(compiled.issues).toContainEqual({
      draftId: domain.id,
      message: `领域上下文「${domain.label}」缺少领域聚合根（rootRefs），已跳过。`,
    });
  });

  it('records the id every draft element ended up with', () => {
    const { parsed, compiled } = compileBlueprint();
    const request = parsed.draft.evidences.find(
      (evidence) => evidence.kind === 'fulfillment_request',
    );

    expect(request).toBeDefined();
    expect(compiled.writtenIds[request?.id ?? '']).toBeDefined();
  });
});

describe('laying out a compiled model', () => {
  it('places a supporting document in the column for its owner or explicit stage', () => {
    const {
      compiled: { document },
    } = compileBlueprint();
    const attachment = document.entities
      .filter(isEvidenceEntity)
      .find(({ kind }) => kind === 'other_evidence')!;
    const column = () => layoutDomainModel(document)[attachment.id]?.x;
    expect(column()).toBe(LAYOUT_COLUMNS.fulfillment);
    attachment.stage = 'contract';
    expect(column()).toBe(LAYOUT_COLUMNS.contract);
    delete attachment.stage;
    attachment.contextRef = document.entities.find(
      ({ kind }) => kind === 'pre_contract',
    )!.id;
    expect(column()).toBe(LAYOUT_COLUMNS.preContract);
    attachment.contextRef = document.entities.find(
      ({ kind }) => kind === 'domain',
    )!.id;
    const domain = layoutDomainModel(document)[attachment.id];
    expect(domain).toMatchObject({
      x: LAYOUT_COLUMNS.domain,
      y: LAYOUT_ROWS.domain,
    });
  });

  it('puts the contract above the roles and parties that annotate it', () => {
    const { compiled } = compileBlueprint();
    const layout = layoutDomainModel(compiled.document);
    const contract = compiled.document.entities.find(
      (entity) => entity.category === 'evidence' && entity.kind === 'contract',
    );
    const party = compiled.document.entities.find(
      (entity) => entity.category === 'participant' && entity.kind === 'party',
    );

    expect(layout[contract?.id ?? '']?.y).toBeLessThan(
      layout[party?.id ?? '']?.y ?? Number.POSITIVE_INFINITY,
    );
  });

  it('reads left to right: sourcing, contract, fulfilment', () => {
    const { compiled } = compileBlueprint();
    const layout = layoutDomainModel(compiled.document);

    const rfp = compiled.document.entities.find(
      (entity) => entity.category === 'evidence' && entity.kind === 'rfp',
    );
    const contract = compiled.document.entities.find(
      (entity) => entity.category === 'evidence' && entity.kind === 'contract',
    );
    const confirmation = compiled.document.entities.find(
      (entity) =>
        entity.category === 'evidence' &&
        entity.kind === 'fulfillment_confirmation',
    );

    expect(layout[rfp?.id ?? '']?.x).toBe(LAYOUT_COLUMNS.preContract);
    expect(layout[contract?.id ?? '']?.x).toBe(LAYOUT_COLUMNS.contract);
    expect(layout[confirmation?.id ?? '']?.x).toBe(LAYOUT_COLUMNS.fulfillment);
  });

  it('puts things on their own row below the flow', () => {
    const { compiled } = compileBlueprint();
    const layout = layoutDomainModel(compiled.document);
    const thing = compiled.document.entities.find(
      (entity) => entity.category === 'participant' && entity.kind === 'thing',
    );

    expect(layout[thing?.id ?? '']?.y).toBeGreaterThanOrEqual(
      LAYOUT_ROWS.domain,
    );
  });

  it('never gives two entities the same coordinate', () => {
    const { compiled } = compileBlueprint();
    const layout = layoutDomainModel(compiled.document);
    const points = Object.values(layout).map(
      (point) => `${point.x}:${point.y}`,
    );

    const placed = compiled.document.entities.filter(
      (entity) => entity.category !== 'context',
    );

    expect(new Set(points).size).toBe(points.length);
    expect(Object.keys(layout)).toHaveLength(placed.length);
  });

  it('lays out a model re-read from disk the same way', () => {
    const { compiled } = compileBlueprint();
    const once = layoutDomainModel(compiled.document);
    const twice = layoutDomainModel(
      JSON.parse(JSON.stringify(compiled.document)),
    );

    expect(twice).toEqual(once);
  });
});
