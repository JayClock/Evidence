import { Ajv2020 } from 'ajv/dist/2020.js';
import { escapeJsonPointerSegment } from '@evidence/schema';
import type { IPrismDiagnostic } from '@stoplight/prism-core';
import type { IHttpResponse } from '@stoplight/prism-http';
import { validateOutput } from '@stoplight/prism-http/dist/validator/index.js';
import { prismOperations } from './localOpenApi.js';

export interface DriftIssue {
  readonly type:
    | 'extraneous_field'
    | 'missing_required'
    | 'type_mismatch'
    | 'schema_mismatch';
  /** RFC 6901 JSON Pointer, including the offending property when available. */
  readonly path: string;
  readonly message: string;
  readonly keyword: string;
}
export interface DriftReport {
  readonly hasDrift: boolean;
  readonly issues: readonly DriftIssue[];
}
export type ContractOperation = Awaited<
  ReturnType<typeof prismOperations>
>[number];
type ContractResponse = ContractOperation['responses'][number];
type ResponseHeaders = NonNullable<ContractResponse['headers']>;
type ResponseSchema = NonNullable<ResponseHeaders[number]['schema']>;

const schemaReference = /"\$(?:ref|dynamicRef|recursiveRef)":/;
const resourceIdentity = /"\$(?:id|anchor|dynamicAnchor|recursiveAnchor)":/;
const scopedReference = /"\$(?:dynamicRef|recursiveRef)":/;

function toIssue({ code, path = [], message }: IPrismDiagnostic): DriftIssue {
  const keyword = String(
    code ?? (message.startsWith('Unable to match') ? 'status' : 'content-type'),
  );
  const extra = ['additionalProperties', 'unevaluatedProperties'].includes(
    keyword,
  );
  const property = extra
    ? /(?:; found |: )'(.*)'$/s.exec(message)?.[1]
    : keyword === 'required'
      ? /required property '(.*)'$/s.exec(message)?.[1]
      : undefined;
  // Prism's AJV paths already contain escaped JSON Pointer segments. HTTP
  // headers are kept under /header to distinguish them from JSON properties.
  const segments = path[0] === 'body' ? path.slice(1) : path;
  return {
    type: extra
      ? 'extraneous_field'
      : keyword === 'required'
        ? 'missing_required'
        : ['type', 'format'].includes(keyword)
          ? 'type_mismatch'
          : 'schema_mismatch',
    path: [
      ...segments,
      ...(property === undefined ? [] : [escapeJsonPointerSegment(property)]),
    ]
      .map((key) => `/${key}`)
      .join(''),
    message,
    keyword,
  };
}

export async function loadResponseOperations(document: object) {
  const operations = await prismOperations(document);
  // Check each original schema before Prism normalizes it for output validation.
  const options = {
    strict: false,
    validateFormats: false,
    addUsedSchema: false,
  };
  const guard = new Ajv2020(options);
  const checkedByBundle = new Map<
    unknown,
    {
      schemas: Map<string, ResponseSchema>;
      headers: Map<string, ResponseHeaders>;
      identified: boolean;
    }
  >();
  for (const operation of operations) {
    const bundle = (operation as ContractOperation & { __bundled__?: unknown })
      .__bundled__;
    let checked = checkedByBundle.get(bundle);
    if (!checked) {
      checked = {
        schemas: new Map(),
        headers: new Map(),
        identified: resourceIdentity.test(JSON.stringify(bundle) ?? ''),
      };
      checkedByBundle.set(bundle, checked);
    }
    for (const response of operation.responses) {
      for (const item of [
        ...(response.contents ?? []),
        ...(response.headers ?? []),
      ]) {
        const { schema } = item;
        if (schema === undefined) continue;
        const { 'x-stoplight': annotation, ...definition } =
          schema as typeof schema & {
            'x-stoplight'?: unknown;
          };
        const encoded = JSON.stringify(definition);
        // Prism adds an ID per occurrence. Keep the annotation in the key
        // for any schema that could reach it through a reference.
        const generatedId =
          typeof annotation === 'object' &&
          annotation !== null &&
          'id' in annotation &&
          typeof annotation.id === 'string' &&
          Object.keys(annotation).length === 1;
        const hasReference = schemaReference.test(encoded);
        const key =
          generatedId && !hasReference ? encoded : JSON.stringify(schema);
        const existing = checked.schemas.get(key);
        if (!existing) {
          const validator =
            checked.identified || resourceIdentity.test(key)
              ? new Ajv2020(options)
              : guard;
          if ('$async' in validator.compile({ ...schema, __bundled__: bundle }))
            throw new Error('Asynchronous response schemas are not supported');
          checked.schemas.set(key, schema);
        } else if (!schemaReference.test(key)) {
          // Prism caches output validators by schema identity.
          item.schema = existing;
        }
      }
      if (response.headers?.length) {
        const key = JSON.stringify(
          response.headers.map(({ id: _id, ...header }) => header),
        );
        if (schemaReference.test(key)) continue;
        // The header validator uses the identity of the ordered parameter list.
        const existing = checked.headers.get(key);
        if (existing) response.headers = existing;
        else checked.headers.set(key, response.headers);
      }
    }
  }
  return operations;
}

export function inspectResponseDrift(
  operation: ContractOperation,
  response: IHttpResponse,
): DriftReport {
  const normalized = {
    ...response,
    headers: Object.fromEntries(new Headers(response.headers)),
  };
  let issues: DriftIssue[];
  try {
    const result = validateOutput({ resource: operation, element: normalized });
    issues = result._tag === 'Left' ? result.left.map(toIssue) : [];
  } catch (error) {
    issues = [
      {
        type: 'schema_mismatch',
        path: '',
        keyword: 'response',
        message: error instanceof Error ? error.message : String(error),
      },
    ];
  }
  return { hasDrift: issues.length > 0, issues };
}

interface ManifestResponse {
  schema: Record<string, unknown>;
  statuses: Iterable<number>;
}

const componentName = (index: number) =>
  index ? `Response${index}` : 'Response';
const responseOperationId = (index: number) =>
  index ? `response${index}` : 'response';

export function responseSchemaDocument(
  entries: readonly ManifestResponse[],
  mediaType: string,
) {
  const schemas = Object.fromEntries(
    entries.map(({ schema }, index) => {
      const name = componentName(index);
      // Rebase fragment pointers from the manifest schema root into its component.
      const local: unknown = JSON.parse(
        JSON.stringify(schema, (key, value: unknown) =>
          (key === '$ref' || key === '$dynamicRef') &&
          typeof value === 'string' &&
          value.startsWith('#/')
            ? `#/components/schemas/${name}${value.slice(1)}`
            : value,
        ),
      );
      return [name, local];
    }),
  );
  const paths = Object.fromEntries(
    entries.map(({ statuses }, index) => {
      const operationId = responseOperationId(index);
      const $ref = `#/components/schemas/${componentName(index)}`;
      const responses = Object.fromEntries(
        Array.from(statuses, (status) => [
          status,
          {
            description: 'Expected response',
            content: { [mediaType]: { schema: { $ref } } },
          },
        ]),
      );
      return [`/${operationId}`, { get: { operationId, responses } }];
    }),
  );
  return {
    openapi: '3.1.0',
    info: { title: 'Acceptance response', version: '1' },
    components: { schemas },
    paths,
  };
}

export async function loadManifestResponses(
  entries: readonly (ManifestResponse & { ref: string })[],
  mediaType: string,
) {
  const shared: (typeof entries)[number][] = [];
  const batches = [shared];
  for (const entry of entries) {
    const encoded = JSON.stringify(entry.schema);
    // A resource identifier or dynamic scope can affect reference resolution.
    // Keep such schemas in their original single-operation documents.
    if (resourceIdentity.test(encoded) || scopedReference.test(encoded))
      batches.push([entry]);
    else shared.push(entry);
  }
  const compiled = await Promise.all(
    batches
      .filter(({ length }) => length > 0)
      .map(async (batch) => {
        const operations = await loadResponseOperations(
          responseSchemaDocument(batch, mediaType),
        );
        const byId = new Map(
          operations.map((operation) => [operation.iid, operation]),
        );
        return batch.map(({ ref }, index) => {
          const operation = byId.get(responseOperationId(index));
          if (!operation)
            throw new Error(`Missing operation for response schema '${ref}'`);
          const byStatus = new Map<number, ContractOperation>();
          for (const response of operation.responses)
            byStatus.set(Number(response.code), {
              ...operation,
              responses: [response],
            });
          return [ref, byStatus] as const;
        });
      }),
  );
  return new Map(compiled.flat());
}
