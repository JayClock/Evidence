import { posix } from 'node:path';
import {
  compactCanonicalJson,
  prettyCanonicalJson as canonicalJson,
  compareText,
  digestBytes,
  encodeUriJsonPointerSegment,
  decodeUriJsonPointerSegment,
  isRecord,
} from '@evidence/schema';
import type { DeliveryContract } from './contractBuilder.js';

export interface DeliveryFile {
  path: string;
  content: string;
}

export const openApiEntry = 'openapi.json';
export const isOpenApiUnit = (file: string) =>
  /^(?:paths|components\/(?:schemas|examples))\/[a-z0-9_.-]+\.json$/i.test(
    file,
  );

const device = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

function allocate(
  keys: readonly string[],
  directory: string,
  slug: (key: string) => string,
) {
  const stems = keys.map((key) => {
    const raw =
      slug(key)
        .replace(/[^a-z0-9_.-]+/gi, '-')
        .replace(/^\.+|\.+$/g, '') || 'root';
    return [
      key,
      (device.test(raw) ? `_${raw}` : raw).slice(0, 160).replace(/\.+$/g, ''),
    ] as const;
  });
  const counts = new Map<string, number>();
  for (const [, stem] of stems)
    counts.set(stem.toLowerCase(), (counts.get(stem.toLowerCase()) ?? 0) + 1);
  const used = new Set(counts.keys());
  return new Map(
    stems
      .sort(([a], [b]) => compareText(a, b))
      .map(([key, stem]) => {
        let name = stem;
        if (counts.get(stem.toLowerCase())! > 1 || stem !== slug(key)) {
          const hash = digestBytes(key).slice(0, 12);
          name = `${stem}-${hash}`;
          for (let n = 2; used.has(name.toLowerCase()); n++)
            name = `${stem}-${hash}-${n}`;
          used.add(name.toLowerCase());
        }
        return [key, `${directory}/${name}.json`];
      }),
  );
}

type JsonObject = Record<string, unknown>;
type Position =
  | 'oas'
  | 'map'
  | 'schema'
  | 'schemaMap'
  | 'example'
  | 'exampleMap';
const schemaMaps = new Set([
  'properties',
  '$defs',
  'definitions',
  'patternProperties',
  'dependentSchemas',
]);
const schemaLists = new Set(['allOf', 'anyOf', 'oneOf', 'prefixItems']);
const schemaChildren = new Set([
  'items',
  'additionalProperties',
  'additionalItems',
  'contains',
  'not',
  'if',
  'then',
  'else',
  'propertyNames',
  'unevaluatedProperties',
  'unevaluatedItems',
  'contentSchema',
]);
const oasMaps = new Set([
  'paths',
  'responses',
  'content',
  'headers',
  'links',
  'webhooks',
  'callbacks',
  'encoding',
  'parameters',
  'pathItems',
  'requestBodies',
  'securitySchemes',
]);

/** Walk generated OAS 3.1 reference positions, never instance data such as example values. */
export function mapContractReferences(
  input: unknown,
  position: Position,
  rewrite: (ref: string) => string,
  hoist?: (example: JsonObject, name: string, location: string) => JsonObject,
  location = '',
): unknown {
  if (Array.isArray(input))
    return input.map((item, i) =>
      mapContractReferences(
        item,
        position,
        rewrite,
        hoist,
        hoist ? `${location}/${i}` : '',
      ),
    );
  if (!input || typeof input !== 'object') return input;
  const obj = input as JsonObject;
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => {
      const next = hoist
        ? `${location}/${encodeUriJsonPointerSegment(key)}`
        : '';
      const visit = (child: Position) =>
        mapContractReferences(value, child, rewrite, hoist, next);
      if (position === 'schemaMap') return [key, visit('schema')];
      if (position === 'map') return [key, visit('oas')];
      if (position === 'exampleMap')
        return [
          key,
          hoist && value && typeof value === 'object' && !('$ref' in value)
            ? hoist(value as JsonObject, key, next)
            : visit('example'),
        ];
      if (key === '$ref' && typeof value === 'string')
        return [key, rewrite(value)];
      if (position === 'schema') {
        if (schemaMaps.has(key)) return [key, visit('schemaMap')];
        if (schemaLists.has(key) || schemaChildren.has(key))
          return [key, visit('schema')];
        return [key, value];
      }
      if (
        position === 'example' ||
        key.startsWith('x-') ||
        key === 'example' ||
        key === 'default'
      )
        return [key, value];
      if (key === 'schema') return [key, visit('schema')];
      if (key === 'schemas') return [key, visit('schemaMap')];
      if (key === 'examples')
        return [key, Array.isArray(value) ? value : visit('exampleMap')];
      return [
        key,
        visit(oasMaps.has(key) && !Array.isArray(value) ? 'map' : 'oas'),
      ];
    }),
  );
}

const family = (file: string): Position =>
  file.startsWith('components/schemas/')
    ? 'schema'
    : file.startsWith('components/examples/')
      ? 'example'
      : 'oas';
const relativeRef = (source: string, target: string, fragment = '') => {
  const relative = posix.relative(posix.dirname(source), target);
  return `${relative.startsWith('.') ? relative : `./${relative}`}${fragment}`;
};

export interface SplitOpenApiContract {
  files: DeliveryFile[];
  pathFileByPath: Map<string, string>;
  schemaFileByName: Map<string, string>;
}

/** Place named operation examples in components before allocating file names. */
export function hoistOpenApiExamples(contract: DeliveryContract) {
  const examples: JsonObject = { ...contract.components.examples };
  const items = Object.fromEntries(
    Object.entries(contract.paths).map(([path, item]) => [
      path,
      mapContractReferences(
        item,
        'oas',
        (ref) => ref,
        (example, name, location) => {
          const base = `${name}_${digestBytes(`${path}#${location}`).slice(0, 12)}`;
          let key = base;
          for (let suffix = 2; Object.hasOwn(examples, key); suffix++)
            key = `${base}_${suffix}`;
          examples[key] = example;
          return {
            $ref: `#/components/examples/${encodeUriJsonPointerSegment(key)}`,
          };
        },
      ),
    ]),
  );
  return {
    ...contract,
    paths: items,
    components: { ...contract.components, examples },
  };
}

export function splitOpenApiContract(
  contract: DeliveryContract,
): SplitOpenApiContract {
  const prepared = hoistOpenApiExamples(contract);
  const {
    paths,
    components: { schemas, examples },
  } = prepared;
  const pathFileByPath = allocate(Object.keys(paths), 'paths', (key) =>
    key.slice(1).replaceAll('/', '--').replace(/[{}]/g, ''),
  );
  const schemaFileByName = allocate(
    Object.keys(schemas),
    'components/schemas',
    (key) => key,
  );
  const exampleFileByName = allocate(
    Object.keys(examples),
    'components/examples',
    (key) => key,
  );
  const maps = {
    paths: pathFileByPath,
    schemas: schemaFileByName,
    examples: exampleFileByName,
  };
  const refs = new Map<string, string>();
  const units: [string, unknown][] = [];
  function split(values: JsonObject, kind: keyof typeof maps) {
    return Object.fromEntries(
      [...maps[kind]].map(([key, file]) => {
        refs.set(
          `#/${kind === 'paths' ? '' : 'components/'}${kind}/${encodeUriJsonPointerSegment(key)}`,
          file,
        );
        units.push([file, values[key]]);
        return [key, { $ref: `./${file}` }];
      }),
    );
  }
  const root = {
    ...prepared,
    paths: split(paths, 'paths'),
    components: {
      ...prepared.components,
      schemas: split(schemas, 'schemas'),
      examples: split(examples, 'examples'),
    },
  };
  const rewrite = (source: string, ref: string) => {
    if (!ref.startsWith('#/')) return ref;
    const match =
      /^(#\/(?:paths|components\/(?:schemas|examples))\/)([^/]+)(.*)$/.exec(
        ref,
      );
    const file =
      match &&
      refs.get(
        match[1]! +
          encodeUriJsonPointerSegment(decodeUriJsonPointerSegment(match[2]!)),
      );
    if (file && match)
      return relativeRef(source, file, match[3] ? `#${match[3]}` : '');
    return source === openApiEntry
      ? ref
      : relativeRef(source, openApiEntry, ref);
  };
  return {
    pathFileByPath,
    schemaFileByName,
    files: [
      {
        path: openApiEntry,
        content: canonicalJson(
          mapContractReferences(root, 'oas', (ref) =>
            rewrite(openApiEntry, ref),
          ),
        ),
      },
      ...units
        .sort(([a], [b]) => compareText(a, b))
        .map(([path, value]) => {
          const position = family(path);
          const unit = mapContractReferences(value, position, (ref) =>
            rewrite(path, ref),
          );
          return {
            path,
            content:
              position === 'example'
                ? `${compactCanonicalJson(unit)}\n`
                : canonicalJson(unit),
          };
        }),
    ],
  };
}

/** Resolve a URI inside the generated contract tree; never load arbitrary files or URLs. */
export function contractReferenceTarget(from: string, ref: string) {
  const hash = ref.indexOf('#');
  const uri = hash < 0 ? ref : ref.slice(0, hash);
  const fragment = hash < 0 ? '' : ref.slice(hash + 1);
  if (!uri) return { file: from, fragment };
  if (/[:%\\?]/.test(uri) || uri.startsWith('/'))
    throw new Error(`OPENAPI_INVALID: unsupported reference ${ref}`);
  const file = posix.join(posix.dirname(from), uri);
  if (file !== openApiEntry && !isOpenApiUnit(file))
    throw new Error(`OPENAPI_INVALID: reference outside contract: ${ref}`);
  return { file, fragment };
}

export function contractDocuments(files: readonly DeliveryFile[]) {
  const seen = new Set<string>();
  return new Map(
    files.map(({ path, content }) => {
      if (
        (path !== openApiEntry && !isOpenApiUnit(path)) ||
        seen.has(path.toLowerCase())
      )
        throw new Error(
          `OPENAPI_INVALID: invalid or duplicate contract file ${path}`,
        );
      seen.add(path.toLowerCase());
      return [path, JSON.parse(content) as JsonObject];
    }),
  );
}

export function mapUnitReferences(
  file: string,
  value: unknown,
  rewrite: (ref: string) => string,
) {
  return mapContractReferences(value, family(file), rewrite) as JsonObject;
}

/** Bundle this fixed layout back into standard OpenAPI positions, keeping recursive refs local. */
export function bundleOpenApiContract(
  files: readonly DeliveryFile[],
): Record<string, unknown> {
  return bundleContractDocuments(contractDocuments(files));
}

export function bundleContractDocuments(
  documents: ReadonlyMap<string, JsonObject>,
) {
  const root = documents.get(openApiEntry);
  if (!root) throw new Error(`OPENAPI_INVALID: missing ${openApiEntry}`);
  const positions = new Map<string, string>([[openApiEntry, '#']]);
  const placed: [JsonObject, string, string][] = [];
  function place(values: unknown, prefix: string) {
    for (const [key, value] of Object.entries((values ?? {}) as JsonObject)) {
      if (
        !value ||
        typeof value !== 'object' ||
        !('$ref' in value) ||
        typeof value.$ref !== 'string' ||
        value.$ref.startsWith('#')
      )
        continue;
      const { file, fragment } = contractReferenceTarget(
        openApiEntry,
        value.$ref,
      );
      // Generated unit index entries always refer to an entire standalone file.
      if (fragment || !documents.has(file) || positions.has(file))
        throw new Error(`OPENAPI_INVALID: invalid unit ${value.$ref}`);
      positions.set(file, `${prefix}/${encodeUriJsonPointerSegment(key)}`);
      placed.push([values as JsonObject, key, file]);
    }
  }
  place(root.paths, '#/paths');
  const components = root.components as JsonObject | undefined;
  place(components?.schemas, '#/components/schemas');
  place(components?.examples, '#/components/examples');
  for (const [container, key, file] of placed) {
    let unit = documents.get(file)!;
    if (
      family(file) === 'example' &&
      isRecord(unit) &&
      typeof unit.$ref === 'string' &&
      unit.$ref.startsWith('./') &&
      // The explicit root fragment distinguishes a shared file body from a model reference.
      unit.$ref.endsWith('#') &&
      Object.keys(unit).length === 1
    ) {
      const { file: target, fragment } = contractReferenceTarget(
        file,
        unit.$ref,
      );
      const shared = documents.get(target);
      if (
        !fragment &&
        family(target) === 'example' &&
        positions.has(target) &&
        isRecord(shared) &&
        !Object.hasOwn(shared, '$ref')
      )
        unit = structuredClone(shared);
    }
    container[key] = mapUnitReferences(file, unit, (ref) => {
      const target = contractReferenceTarget(file, ref);
      const prefix = positions.get(target.file);
      if (!prefix) throw new Error(`OPENAPI_INVALID: missing unit for ${ref}`);
      return prefix + target.fragment;
    });
  }
  return root;
}
