import {
  DomainModelValidationError,
  domainHierarchy,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import { ZodError } from 'zod';
import { ModelMutationError } from '../mutations/errors.js';
import { assertRelationshipValid } from '../mutations/relationshipGuards.js';
import { findEntityByRef } from '../mutations/resolveRef.js';

type Path = readonly (string | number)[];

export interface OperatorDiagnostic {
  code: string;
  /** In the operator input, not the generated document. */
  inputPath?: Path;
  /** Model-wide business key for entities, rule ID for rules. */
  objectRef?: string;
  contextRef?: string;
  /** Existing business keys, including resolvable keys from the same batch. */
  candidates?: readonly string[];
  requiredAction?: string;
}

// Preserve the original error types for callers that use the model session
// directly. Capture location while the Immer draft is still readable.
const diagnostics = new WeakMap<object, OperatorDiagnostic>();

export function operatorDiagnosticOf(
  error: unknown,
): OperatorDiagnostic | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const captured = diagnostics.get(error);
  if (captured) return captured;
  if (!(error instanceof ModelMutationError)) return undefined;
  const requiredAction = actionFor(error.code);
  return { code: error.code, ...(requiredAction && { requiredAction }) };
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function matchingItems(
  value: unknown,
  match: (item: Record<string, unknown>) => boolean,
  path: Path = [],
): Path[] {
  if (Array.isArray(value))
    return value.flatMap((entry, index) =>
      matchingItems(entry, match, [...path, index]),
    );
  if (!record(value)) return [];
  return [
    ...(match(value) ? [path] : []),
    ...Object.entries(value).flatMap(([key, entry]) =>
      matchingItems(entry, match, [...path, key]),
    ),
  ];
}

const parsePath = (path: string): Path =>
  [...path.matchAll(/\[(\d+)\]|([^.[\]]+)/gu)].map(([, index, key]) =>
    index === undefined ? key! : Number(index),
  );

const existingKey = (document: DomainModelDocument, ref: string) =>
  findEntityByRef(document, ref)?.key ?? ref;

function actionFor(code: string): string | undefined {
  switch (code) {
    case 'transaction.stale':
      return '请重新读取当前修订，核对目标和字段后重新提交。';
    case 'key.duplicate':
      return '改用未被占用的业务键，或确认应复用已有对象而非新建。';
    case 'entity.domainHierarchy.ambiguousParent':
      return '请确认唯一聚合父级；若对象独立寻址，将其声明为领域根。';
    case 'context.responsibility':
    case 'entity.responsibleRole.foreign':
    case 'entity.responsibleRole.notPartyRole':
    case 'entity.responsibleRole.unresolved':
      return '请确认由本上下文哪一位有资格的当事方签发，不要替用户指定责任方。';
    case 'relationship.references.crossContext':
      return '请核对实际来源和上下文；不能用非法直连代替业务来源。';
    case 'rule.binding.noSource':
      return '请确认该绑定所需的真实凭证、字段或业务时钟；缺少来源时保留待确认，不要补造事实。';
  }
  return undefined;
}

export function captureOperatorDiagnostic(
  error: unknown,
  input: unknown,
  before: DomainModelDocument,
  draft?: DomainModelDocument,
): void {
  if (typeof error !== 'object' || error === null) return;
  const zod = error instanceof ZodError ? error.issues[0] : undefined;
  const validation =
    error instanceof DomainModelValidationError ? error.issues[0] : undefined;
  const mutation = error instanceof ModelMutationError ? error : undefined;
  const code =
    mutation?.code ??
    validation?.code ??
    (zod?.code === 'custom' &&
    typeof zod.params?.['validationCode'] === 'string'
      ? zod.params['validationCode']
      : zod?.code);
  if (!code) return;

  if (!draft && zod) {
    diagnostics.set(error, {
      code,
      inputPath: zod.path.map((part) =>
        typeof part === 'symbol' ? String(part) : part,
      ),
    });
    return;
  }
  const model = draft ?? before;
  const location = mutation?.location;
  const documentPath = validation
    ? parsePath(validation.path)
    : zod?.path.map((part) => (typeof part === 'symbol' ? String(part) : part));
  const [collection, index] = documentPath ?? [];
  const validated =
    typeof index === 'number'
      ? collection === 'entities'
        ? model.entities[index]
        : collection === 'rules'
          ? model.rules[index]
          : undefined
      : undefined;
  const objectRef =
    location?.objectRef ??
    (validated && 'key' in validated ? validated.key : validated?.id) ??
    validation?.objectId;
  let context =
    location?.contextRef ??
    (validated && 'contextRef' in validated ? validated.contextRef : undefined);
  const field = location?.field ?? documentPath?.slice(2) ?? [];
  const relation = location?.relationship;
  let candidates = location?.candidates;
  let inputPath: Path | undefined;

  if (relation && draft) {
    const source = existingKey(model, relation.sourceRef);
    const target = existingKey(model, relation.targetRef);
    const matchesTarget = (ref: unknown) =>
      ref === target || ref === relation.targetRef;
    const owners = matchingItems(
      input,
      (item) =>
        item.key === source ||
        item.ref === source ||
        item.ref === relation.sourceRef,
    );
    const links = matchingItems(
      input,
      (item) =>
        matchesTarget(item.targetRef) &&
        (item.sourceRef === undefined ||
          item.sourceRef === source ||
          item.sourceRef === relation.sourceRef),
    );
    const link =
      links.find((path) =>
        owners.some((owner) => owner.every((part, i) => path[i] === part)),
      ) ?? links.find((path) => path[0] === 'relationships');
    if (link) inputPath = [...link, ...field];
    if (code === 'relationship.references.crossContext')
      candidates = draft.entities.flatMap(({ id, key }) => {
        try {
          assertRelationshipValid(draft, { ...relation, targetRef: id });
          return [key];
        } catch (cause) {
          if (!(cause instanceof ModelMutationError)) throw cause;
          return [];
        }
      });
  }
  if (objectRef && !inputPath) {
    const owners = matchingItems(
      input,
      (item) =>
        item.key === objectRef ||
        item.id === objectRef ||
        item.ref === objectRef ||
        (typeof item.ref === 'string' &&
          existingKey(model, item.ref) === objectRef),
    );
    // When the key was not already owned, it is the second creation that failed.
    const path =
      owners[
        code === 'key.duplicate' &&
        !findEntityByRef(before, objectRef) &&
        owners.length > 1
          ? 1
          : 0
      ];
    if (path) {
      inputPath = [...path, ...field];
      if (!context && record(input)) {
        const [section, index] = path;
        const owner =
          section === 'contracts' &&
          typeof index === 'number' &&
          Array.isArray(input.contracts)
            ? input.contracts[index]
            : section === 'preContract'
              ? input.preContract
              : input.context;
        if (record(owner) && typeof owner.key === 'string') context = owner.key;
        else if (typeof input.contractContextRef === 'string')
          context = input.contractContextRef;
      }
    }
  }
  if (
    code === 'entity.domainHierarchy.ambiguousParent' &&
    validated &&
    'key' in validated
  ) {
    const owner = context && findEntityByRef(model, context);
    if (inputPath) inputPath = [...inputPath, 'tracesTo'];
    if (owner && owner.category === 'context') {
      const parents = domainHierarchy(model, owner).parents.get(validated.id);
      candidates =
        parents && [...parents].map((ref) => existingKey(model, ref));
    }
  }
  const requiredAction = actionFor(code);
  diagnostics.set(error, {
    code,
    ...(inputPath && { inputPath }),
    ...(objectRef && { objectRef }),
    ...(context && { contextRef: existingKey(model, context) }),
    ...(candidates && { candidates: [...new Set(candidates)].sort() }),
    ...(requiredAction && { requiredAction }),
  });
}
