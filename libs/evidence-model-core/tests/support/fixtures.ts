import { readdirSync, readFileSync } from 'node:fs';
import type {
  ContextEntityAST,
  DomainModelDocument,
  EntityAST,
  EvidenceEntityAST,
  ParticipantEntityAST,
  RoleEntityAST,
} from '@evidence/schema';

const root = new URL(
  '../../../evidence-schema/tests/fixtures/product-procurement/',
  import.meta.url,
);
const readJson = (file: string) =>
  JSON.parse(readFileSync(new URL(file, root), 'utf8'));
const collection = (dir: string) =>
  readdirSync(new URL(dir + '/', root))
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => readJson(dir + '/' + name));
export const loadFixtureModel = (): DomainModelDocument => ({
  manifest: readJson('model.json'),
  entities: collection('entities'),
  relationships: collection('relationships'),
  rules: collection('rules'),
  stories: [],
  readStories: [],
  journeys: [],
});

export function cloneDocument(
  document: DomainModelDocument,
): DomainModelDocument {
  return structuredClone(document);
}

const requireCategory = <TCategory extends EntityAST['category']>(
  document: DomainModelDocument,
  entityId: string,
  category: TCategory,
): Extract<EntityAST, { category: TCategory }> => {
  const entity = requireEntity(document, entityId);

  if (entity.category !== category) {
    throw new Error(
      `fixture entity '${entityId}' is ${entity.category}, expected ${category}`,
    );
  }

  return entity as Extract<EntityAST, { category: TCategory }>;
};

export function requireEvidence(
  document: DomainModelDocument,
  entityId: string,
): EvidenceEntityAST {
  return requireCategory(document, entityId, 'evidence');
}

export function requireContext(
  document: DomainModelDocument,
  entityId: string,
): ContextEntityAST {
  return requireCategory(document, entityId, 'context');
}

export function requireRole(
  document: DomainModelDocument,
  entityId: string,
): RoleEntityAST {
  return requireCategory(document, entityId, 'role');
}

export function requireParticipant(
  document: DomainModelDocument,
  entityId: string,
): ParticipantEntityAST {
  return requireCategory(document, entityId, 'participant');
}

export function requireEntity(
  document: DomainModelDocument,
  entityId: string,
): EntityAST {
  const entity = document.entities.find((item) => item.id === entityId);

  if (entity === undefined) {
    throw new Error(`fixture entity '${entityId}' is missing`);
  }

  return entity;
}
