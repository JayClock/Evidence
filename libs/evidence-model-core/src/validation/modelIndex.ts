import type { $ZodIssueCustom } from 'zod/v4/core';
import type { EntityAST, RelationshipAST, RuleAST } from '@evidence/schema';
import type { ValidationCode } from './errors.js';

interface IndexedEntity {
  value: EntityAST;
  position: number;
}

export interface ModelIndex {
  entities: Map<string, IndexedEntity>;
  rules: Map<string, RuleAST>;
  outgoing: ReadonlyMap<string, readonly RelationshipAST[]>;
  targetsOfEvidence: ReadonlySet<string>;
}

export type Path = (string | number)[];
export type IssueContext = {
  addIssue(issue: $ZodIssueCustom & Record<string, unknown>): void;
};

export const addIssue = (
  ctx: IssueContext,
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
