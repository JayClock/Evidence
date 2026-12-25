import { z } from 'zod';
import {
  ENTITY_ID_PATTERN,
  type DomainModelDocument,
  type EntityAST,
} from '@evidence/schema';
import { fail } from './guards.js';

export const EntityRefSchema = z
  .string()
  .min(1)
  .describe('Entity UUID or model-wide business key.');

type EntityKind = EntityAST['kind'];

export function findEntityByRef(
  model: DomainModelDocument,
  ref: string,
): EntityAST | undefined {
  const field = ENTITY_ID_PATTERN.test(ref) ? 'id' : 'key';
  return model.entities.find((entity) => entity[field] === ref);
}

export function resolveEntityInDraft(
  model: DomainModelDocument,
  ref: string,
  expectedKind?: EntityKind | readonly EntityKind[],
): EntityAST {
  const entity = findEntityByRef(model, ref);
  if (!entity)
    return fail('entity.notFound', `找不到业务对象 ${ref}。`, [], {
      kind: 'entity',
      reference: ref,
    });
  if (
    expectedKind &&
    !(
      typeof expectedKind === 'string' ? [expectedKind] : expectedKind
    ).includes(entity.kind)
  )
    return fail('entity.shape', `业务对象 ${ref} 的类型应为 ${expectedKind}。`);
  return entity;
}

export const entityIdOf = (model: DomainModelDocument, ref: string) =>
  resolveEntityInDraft(model, ref).id;
