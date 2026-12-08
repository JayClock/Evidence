import { describe, expect, it } from 'vitest';

import {
  deriveModelId,
  strictValidateDomainModel,
} from '@evidence-poc/evidence-schema';

import { resolve } from 'node:path';
import { createStarterModels } from '@evidence-poc/desktop-services';

const { createStarterDocument, listProjectTemplates } = createStarterModels(
  resolve(import.meta.dirname, '../../starter-models'),
);

const starterContext = { name: '采购履约模型', modelId: 'procurement-demo' };

const VALID_TEMPLATES = [
  'procurement',
  'subscription',
  'service_blueprint',
] as const;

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

  it.each(VALID_TEMPLATES)(
    'ships a statically valid %s model',
    (templateId) => {
      const document = createStarterDocument(templateId, starterContext);
      const result = strictValidateDomainModel(document);

      expect(result.issues).toEqual([]);
      expect(result.valid).toBe(true);
    },
  );

  it.each(VALID_TEMPLATES)(
    'uses the caller name and id in %s',
    (templateId) => {
      const document = createStarterDocument(templateId, starterContext);

      expect(document.manifest.id).toBe('procurement-demo');
      expect(document.manifest.name).toBe('采购履约模型');
      expect(document.manifest.entryContextRefs.length).toBeGreaterThan(0);
    },
  );

  it.each(VALID_TEMPLATES)(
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

  it('describes every template card with its real counts', () => {
    const templates = listProjectTemplates();
    const procurement = createStarterDocument('procurement', starterContext);

    expect(templates.map((template) => template.id)).toEqual([
      'blank',
      'procurement',
      'subscription',
      'service_blueprint',
    ]);

    const card = templates.find((template) => template.id === 'procurement');

    expect(card?.entityCount).toBe(procurement.entities.length);
    expect(card?.relationshipCount).toBe(procurement.relationships.length);
    expect(card?.ruleCount).toBe(procurement.rules.length);
    expect(templates[0]?.entityCount).toBe(0);
  });

  it('derives an id the manifest grammar accepts', () => {
    expect(deriveModelId('Product Procurement')).toBe('product-procurement');
    expect(deriveModelId('   ')).toMatch(/^model-[a-z0-9]+$/);
    expect(deriveModelId('采购模型', 1_700_000_000_000)).toMatch(
      /^model-[a-z0-9]+$/,
    );
  });
});
