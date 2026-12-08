import { Ajv2020 } from 'ajv/dist/2020.js';
import { escapeJsonPointerSegment } from '@evidence-poc/evidence-schema';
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
  // Prism intentionally suppresses schema compilation failures in its validator.
  // Compile once without inspecting any payload to reject invalid definitions.
  const guard = new Ajv2020({
    strict: false,
    validateFormats: false,
    addUsedSchema: false,
  });
  for (const operation of operations) {
    const bundle = (operation as ContractOperation & { __bundled__?: unknown })
      .__bundled__;
    for (const response of operation.responses) {
      for (const { schema } of [
        ...(response.contents ?? []),
        ...(response.headers ?? []),
      ]) {
        if (schema !== undefined)
          guard.compile({ ...schema, __bundled__: bundle });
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

export function responseSchemaDocument(
  schema: Record<string, unknown>,
  status: number,
  mediaType: string,
) {
  const prefix = '#/components/schemas/Response';
  const local = JSON.parse(
    JSON.stringify(schema, (key, value: unknown) =>
      (key === '$ref' || key === '$dynamicRef') &&
      typeof value === 'string' &&
      value.startsWith('#/')
        ? prefix + value.slice(1)
        : value,
    ),
  );
  return {
    openapi: '3.1.0',
    info: { title: 'Acceptance response', version: '1' },
    // JSON Schema fragment pointers in a manifest are relative to the embedded
    // schema root, not to the synthetic OpenAPI document.
    components: { schemas: { Response: local } },
    paths: {
      '/response': {
        get: {
          operationId: 'response',
          responses: {
            [status]: {
              description: 'Expected response',
              content: {
                [mediaType]: {
                  schema: { $ref: '#/components/schemas/Response' },
                },
              },
            },
          },
        },
      },
    },
  };
}
