import {
  decodeUriJsonPointerSegment,
  encodeUriJsonPointerSegment,
  isRecord,
} from '@evidence/schema';
import {
  visitContractReferences,
  type Position,
} from './contractReferences.js';

export function openApiOperationPointer(path: string, method: string) {
  return `#/paths/${encodeUriJsonPointerSegment(path)}/${method.toLowerCase()}`;
}

export function pointerTarget(document: unknown, pointer: string): unknown {
  if (!pointer.startsWith('#/'))
    throw new Error(`SLICE_OPENAPI_REF: ${pointer}`);
  try {
    let target = document;
    for (const part of pointer.slice(2).split('/')) {
      if (/~(?![01])/.test(decodeURIComponent(part))) throw new Error();
      const key = decodeUriJsonPointerSegment(part);
      if (
        target === null ||
        typeof target !== 'object' ||
        !Object.hasOwn(target, key)
      )
        throw new Error();
      target = Reflect.get(target, key);
    }
    return target;
  } catch {
    throw new Error(`SLICE_OPENAPI_REF: ${pointer}`);
  }
}

function referencePosition(ref: string): Position {
  if (ref.startsWith('#/components/schemas/')) return 'schema';
  if (ref.startsWith('#/components/examples/')) return 'example';
  if (ref.startsWith('#/components/links/')) return 'link';
  return 'oas';
}

/** Keep the original pointers, with a finite table of exactly the referenced nodes. */
export function excerptOpenApiOperation(
  document: object,
  {
    method,
    path,
    operationId,
  }: { method: string; path: string; operationId: string },
  onReference?: (ref: string) => unknown,
) {
  const pointer = openApiOperationPointer(path, method);
  const operation = pointerTarget(document, pointer);
  if (!isRecord(operation) || operation.operationId !== operationId)
    throw new Error(
      `SLICE_OPENAPI_OPERATION: ${pointer} must identify ${operationId}`,
    );
  const item = pointerTarget(
    document,
    pointer.slice(0, pointer.lastIndexOf('/')),
  );
  const parameters =
    isRecord(item) && Array.isArray(item.parameters)
      ? item.parameters
      : undefined;
  const refs = new Map<string, unknown>();
  const queue = new Set<string>();
  const collect = (ref: string) => {
    queue.add(ref);
  };
  visitContractReferences(operation, 'oas', collect);
  if (parameters) visitContractReferences(parameters, 'oas', collect);
  for (const ref of queue) {
    const target = onReference
      ? onReference(ref)
      : pointerTarget(document, ref);
    const position = referencePosition(ref);
    if (
      !ref.startsWith('#/') ||
      (!isRecord(target) &&
        !(position === 'schema' && typeof target === 'boolean'))
    )
      throw new Error(`SLICE_OPENAPI_REF: ${ref}`);
    refs.set(ref, target);
    visitContractReferences(target, position, collect);
  }
  return {
    pointer,
    operation,
    ...(parameters && { parameters }),
    references: Object.fromEntries(refs),
  };
}
