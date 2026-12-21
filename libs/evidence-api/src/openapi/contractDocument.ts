import { isRecord, prettyCanonicalJson } from '@evidence/schema';
import { visitContractReferences } from './contractReferences.js';
import { pointerTarget } from './operationExcerpt.js';

export const openApiEntry = 'openapi.json';

export interface DeliveryFile {
  path: string;
  content: string;
}

export function openApiFile(document: object): DeliveryFile {
  return { path: openApiEntry, content: prettyCanonicalJson(document) };
}

/** Check references before any parser or native tool can resolve them. */
export function assertLocalOpenApiDocument(
  document: unknown,
): asserts document is Record<string, unknown> {
  if (
    !isRecord(document) ||
    typeof document.openapi !== 'string' ||
    !/^3\.1\.\d+$/.test(document.openapi)
  )
    throw new Error('OPENAPI_INVALID: expected a single OpenAPI 3.1 document');
  if (!isRecord(document.info) || typeof document.info.version !== 'string')
    throw new Error('OPENAPI_INVALID: info.version must be a string');
  const checked = new Set<string>();
  const check: Parameters<typeof visitContractReferences>[2] = (
    ref,
    position,
  ) => {
    const key = `${position}:${ref}`;
    if (checked.has(key)) return;
    checked.add(key);
    if (!ref.startsWith('#')) {
      if (/^(?:\.\/)?(?:paths\/|components\/(?:schemas|examples)\/)/i.test(ref))
        throw new Error(
          'OPENAPI_SPLIT_OBSOLETE: Rebuild openapi.json from the corresponding published model version in a separate workspace before comparing or publishing. Preserve the original release.',
        );
      throw new Error(`OPENAPI_INVALID: external reference ${ref}`);
    }
    let target: unknown;
    try {
      target = ref === '#' ? document : pointerTarget(document, ref);
    } catch {
      throw new Error(`OPENAPI_INVALID: unresolved local reference ${ref}`);
    }
    if (
      !isRecord(target) &&
      !(position === 'schema' && typeof target === 'boolean')
    )
      throw new Error(`OPENAPI_INVALID: invalid reference target ${ref}`);
    visitContractReferences(target, position, check);
  };
  visitContractReferences(document, 'oas', check);
}

/** Materialize a Path Item's local reference chain without dereferencing schemas. */
export function resolveOpenApiPathItem(
  document: object,
  item: unknown,
): unknown {
  if (!isRecord(item) || !Object.hasOwn(item, '$ref')) return item;
  const seen = new Set<unknown>([item]);
  let fields: Record<string, unknown> = {};
  let current = item;
  while (typeof current.$ref === 'string') {
    const { $ref, ...siblings } = current;
    fields = { ...siblings, ...fields };
    const target = pointerTarget(document, $ref);
    if (!isRecord(target) || seen.has(target))
      throw new Error(`OPENAPI_INVALID: invalid Path Item reference ${$ref}`);
    seen.add(target);
    current = target;
  }
  return { ...current, ...fields };
}
