import { describe, expect, it } from 'vitest';

import {
  businessCatalog,
  starterModelAssetNames,
  starterModelTemplates,
  strictValidateDomainModel,
  type ProjectTemplateId,
} from '@evidence/model-core';
import { createStarterModels } from '@evidence/runtime';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const templateDirectory = resolve(import.meta.dirname, '../../starter-models');
const { createStarterDocument, listProjectTemplates } =
  createStarterModels(templateDirectory);
const starterContext = { name: '采购履约模型', modelId: 'procurement-demo' };
const nonBlankTemplates = starterModelTemplates
  .map(({ id }) => id)
  .filter((id) => id !== 'blank');

describe('starter models', () => {
  it('gives each project its own mutable copy of the selected template', () => {
    const first = createStarterDocument('procurement', starterContext);
    first.entities.length = 0;
    first.manifest.entryContextRefs.length = 0;
    const next = createStarterDocument('procurement', {
      name: 'Second project',
      modelId: 'second',
    });
    expect(next.manifest).toMatchObject({
      name: 'Second project',
      id: 'second',
    });
    expect(next.entities.length).toBeGreaterThan(0);
    expect(next.manifest.entryContextRefs.length).toBeGreaterThan(0);
    expect(
      listProjectTemplates().find((template) => template.id === 'procurement')
        ?.entityCount,
    ).toBe(next.entities.length);
  });

  it.each(nonBlankTemplates)('ships a complete %s model', (templateId) => {
    const document = createStarterDocument(templateId, starterContext);
    const result = strictValidateDomainModel(document);

    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
    expect(document.manifest.id).toBe(starterContext.modelId);
    expect(document.manifest.name).toBe(starterContext.name);
    expect(document.manifest.entryContextRefs.length).toBeGreaterThan(0);
    expect(document.entities.map(({ kind }) => kind)).toEqual(
      expect.arrayContaining([
        'contract',
        'fulfillment_request',
        'fulfillment_confirmation',
      ]),
    );
    expect(document.rules.length).toBeGreaterThan(0);
  });

  it.each(['procurement', 'subscription', 'service_blueprint'] as const)(
    'uses English business names and Chinese display labels throughout %s',
    (templateId) => {
      const { entities } = createStarterDocument(templateId, starterContext);

      for (const { id, name, label } of entities) {
        expect(label, id).toMatch(/\p{Script=Han}/u);
        expect(label, id).not.toMatch(
          /角色|当事人|上下文|标的物|[（(][A-Za-z]/u,
        );
        expect(name, id).toMatch(/^[A-Za-z0-9 &/.-]+$/u);
        expect(name, id).not.toMatch(/Role|Party|Context|Thing/iu);
      }
    },
  );

  it.each([
    ['procurement', 'role.buyer', 'Buyer', '买方'],
    ['procurement', 'role.seller', 'Seller', '卖方'],
    ['subscription', 'role.reader', 'Subscriber', '订阅用户'],
    ['subscription', 'role.publisher', 'Publisher', '专栏出版方'],
    ['service_blueprint', 'role.client', 'Client', '委托客户'],
    ['service_blueprint', 'role.provider', 'Consulting Provider', '咨询机构'],
  ] as const)(
    'uses the business name in %s for %s',
    (templateId, key, name, label) => {
      const { entities } = createStarterDocument(templateId, starterContext);

      expect(entities.find((entity) => entity.key === key)).toMatchObject({
        name,
        label,
      });
    },
  );

  it('keeps the blank template empty on purpose', () => {
    const document = createStarterDocument('blank', starterContext);

    expect(document.entities).toEqual([]);
    expect(document.relationships).toEqual([]);
    expect(document.rules).toEqual([]);
    expect(document.manifest.id).toBe('procurement-demo');
  });

  it('provides procurement and subscription models with pre-contract and contract contexts', () => {
    const procurement = createStarterDocument('procurement', starterContext);
    const kinds = procurement.entities.map((entity) => entity.kind);

    expect(kinds).toContain('rfp');
    expect(kinds).toContain('proposal');
    expect(kinds).toContain('contract');

    const subscription = createStarterDocument('subscription', starterContext);

    expect(
      subscription.entities.some(
        (entity) => entity.key === 'request.discontinue-refund',
      ),
    ).toBe(true);
    expect(
      subscription.entities.some(
        (entity) => entity.key === 'context.payment-support',
      ),
    ).toBe(true);
  });

  it('ships exactly the registered model assets and attribution', () => {
    expect(readdirSync(templateDirectory).sort()).toEqual(
      [...starterModelAssetNames].sort(),
    );
  });

  it('binds offline templates to distinct known archetypes and preserves legacy IDs', () => {
    const templates = listProjectTemplates();
    const mapped = templates.flatMap(({ id, archetypeId }) =>
      archetypeId ? [{ id, archetypeId }] : [],
    );
    const ids = mapped.map(({ archetypeId }) => archetypeId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      businessCatalog.archetypes.map(({ archetypeId }) => archetypeId),
    ).toEqual(expect.arrayContaining(ids));
    expect(
      templates.filter(({ archetypeId }) => !archetypeId).map(({ id }) => id),
    ).toEqual(['blank', 'service_blueprint']);
    const legacyArchetypes: Partial<Record<ProjectTemplateId, string>> = {
      procurement: 'goods-procurement',
      subscription: 'content-subscription',
    };
    for (const { id, archetypeId } of mapped)
      expect(archetypeId).toBe(legacyArchetypes[id] ?? id);
  });

  it('describes every template card with its real counts', () => {
    for (const card of listProjectTemplates()) {
      const document = createStarterDocument(card.id, starterContext);
      expect(card.name.trim()).not.toBe('');
      expect(card.description.trim()).not.toBe('');
      expect(card.entityCount).toBe(document.entities.length);
      expect(card.relationshipCount).toBe(document.relationships.length);
      expect(card.ruleCount).toBe(document.rules.length);
    }
  });
});
