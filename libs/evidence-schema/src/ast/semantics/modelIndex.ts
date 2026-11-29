import type { RefinementCtx } from 'zod';
import {
  isContextEntity,
  type ContextEntityAST,
  type EntityAST,
  type EvidenceEntityAST,
} from '../entity.js';
import type { RuleAST } from '../rule.js';
import type { ValidationCode } from '../../validation/errors.js';

interface IndexedEntity {
  value: EntityAST;
  position: number;
}

export interface ModelIndex {
  entities: Map<string, IndexedEntity>;
  rules: Map<string, RuleAST>;
}

export type Path = (string | number)[];

export const addIssue = (
  ctx: RefinementCtx,
  code: ValidationCode,
  path: Path,
  message: string,
  objectId?: string,
): void => {
  ctx.addIssue({
    code: 'custom',
    path,
    message,
    params: { validationCode: code, ...(objectId ? { objectId } : {}) },
  });
};

export const entityPath = (index: ModelIndex, id: string): Path => {
  const position = index.entities.get(id)?.position;
  return position === undefined ? ['entities'] : ['entities', position];
};

export const entityOf = (
  index: ModelIndex,
  ref: string | undefined,
): EntityAST | undefined =>
  ref === undefined ? undefined : index.entities.get(ref)?.value;

export const signatureOf = (entity: EntityAST | undefined): string =>
  entity === undefined ? '' : `${entity.category}.${entity.kind}`;

export const ownerContextOf = (
  entity: EntityAST | undefined,
): string | undefined =>
  entity?.category === 'context' ? entity.id : entity?.contextRef;

export const contextOf = (
  index: ModelIndex,
  entity: EntityAST,
): ContextEntityAST | undefined => {
  const ref = entity.category === 'context' ? undefined : entity.contextRef;
  const context = entityOf(index, ref);
  return isContextEntity(context) ? context : undefined;
};

export const rootContractOf = (
  context: ContextEntityAST | undefined,
  index: ModelIndex,
): EvidenceEntityAST | undefined => {
  if (context?.kind !== 'contract') return undefined;

  const roots = context.rootRefs ?? [];
  if (roots.length !== 1) return undefined;
  const root = entityOf(index, roots[0]);
  return root?.category === 'evidence' && root.kind === 'contract'
    ? root
    : undefined;
};
