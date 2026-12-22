import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const isRecord = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
export const isDigest = (value) =>
  typeof value === 'string' && /^sha256:[0-9a-f]{64}$/.test(value);
const digest = (bytes) =>
  `sha256:${createHash('sha256').update(bytes).digest('hex')}`;

export function drift(message) {
  return Object.assign(new Error(message), { status: 'drift' });
}

// Published plan identity uses sorted object keys and one final newline.
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (!isRecord(value)) return JSON.stringify(value);
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
    .join(',')}}`;
}

function isContract(value, kind) {
  return (
    value?.kind === kind &&
    Object.keys(value).length === 3 &&
    isRecord(value.source) &&
    isRecord(value.data)
  );
}

function verifySource(source, expected) {
  if (
    typeof source.modelId !== 'string' ||
    !isDigest(source.modelDigest) ||
    !isDigest(source.policyDigest)
  )
    throw new Error('Expected published model and policy digests');
  for (const [key, value] of Object.entries(expected))
    if (source[key] !== value) throw drift(`Published source ${key} differs`);
}

function resolvePointer(document, pointer) {
  if (typeof pointer !== 'string' || !pointer.startsWith('#/'))
    throw new Error(`Expected a local OpenAPI pointer: ${pointer}`);
  let target = document;
  for (const part of pointer.slice(2).split('/')) {
    const decoded = decodeURIComponent(part);
    if (/~(?![01])/.test(decoded))
      throw new Error(`Invalid OpenAPI pointer: ${pointer}`);
    const key = decoded.replaceAll('~1', '/').replaceAll('~0', '~');
    if (!target || !Object.hasOwn(target, key))
      throw new Error(`Unresolved OpenAPI pointer: ${pointer}`);
    target = target[key];
  }
  return target;
}

export async function checkPublication(workspace, modelId, requireReads) {
  const root = join(workspace, '.evidence');
  const read = async (file, expected) => {
    const bytes = await readFile(join(root, file));
    if (expected !== undefined && expected !== digest(bytes))
      throw drift(`Published asset digest differs: ${file}`);
    return JSON.parse(bytes);
  };
  const manifest = await read('delivery/implementation/manifest.json');
  const plan = await read('acceptance/evidence-acceptance.json');
  const { data } = manifest ?? {};
  if (
    !isContract(manifest, 'ImplementationManifest') ||
    manifest.source.kind !== 'workspace' ||
    data.fileBase !== 'implementation-root' ||
    data.openApiBase !== 'release-root' ||
    data.openApi?.file !== 'openapi.json' ||
    !isDigest(data.openApi.byteDigest) ||
    data.shared?.domainResources?.file !== 'domain-resources.json' ||
    !isDigest(data.shared.domainResources.byteDigest) ||
    !isDigest(data.planDigest) ||
    !Array.isArray(data.slices) ||
    !data.slices.length ||
    !Array.isArray(data.excludedOperations)
  )
    throw new Error(
      'Expected current ImplementationManifest with operations, OpenAPI and domain resources',
    );
  if (
    !isContract(plan, 'AcceptancePlan') ||
    plan.source.kind !== 'workspace' ||
    !Array.isArray(plan.data.flows) ||
    !plan.data.flows.length ||
    !isRecord(plan.data.execution) ||
    !Array.isArray(plan.data.obligations) ||
    !plan.data.obligations.length
  )
    throw new Error('Expected current non-empty AcceptancePlan');
  verifySource(plan.source, { modelId });
  verifySource(manifest.source, plan.source);
  if (data.planDigest !== digest(`${canonicalJson(plan)}\n`))
    throw drift(
      'ImplementationManifest planDigest differs from AcceptancePlan',
    );

  const spec = await read(
    'delivery/release/openapi.json',
    data.openApi.byteDigest,
  );
  if (!/^3\.1\.\d+$/.test(spec?.openapi) || !isRecord(spec.paths))
    throw new Error('Expected OpenAPI 3.1 with paths');
  const resources = await read(
    'delivery/implementation/domain-resources.json',
    data.shared.domainResources.byteDigest,
  );
  if (
    !isContract(resources, 'ImplementationDomainResources') ||
    resources.source.kind !== 'publication' ||
    !Array.isArray(resources.data.reads) ||
    !Array.isArray(resources.data.seeds)
  )
    throw new Error('Expected current ImplementationDomainResources');
  const { modelDigest, policyDigest } = manifest.source;
  verifySource(resources.source, {
    modelId,
    modelDigest,
    policyDigest,
    planDigest: data.planDigest,
  });
  if (requireReads && !resources.data.reads.length)
    throw new Error('Expected published domain reads');

  const operations = new Map();
  const operationIds = new Set();
  function register(operation, sliceKey) {
    const { pointer, operationId, method, path, routeId } = operation;
    const verb = method.toLowerCase();
    const target = resolvePointer(spec, pointer);
    if (
      !operationId ||
      !routeId ||
      operations.has(routeId) ||
      operationIds.has(operationId) ||
      target !== spec.paths[path]?.[verb] ||
      target?.operationId !== operationId
    )
      throw new Error(
        `Invalid OpenAPI operation binding: ${routeId} ${method} ${path}`,
      );
    operations.set(routeId, { operation, sliceKey });
    operationIds.add(operationId);
  }
  for (const { sliceKey, operations: sliceOperations } of data.slices) {
    if (!sliceKey || !Array.isArray(sliceOperations) || !sliceOperations.length)
      throw new Error(
        `Expected operations for implementation slice ${sliceKey}`,
      );
    for (const operation of sliceOperations) register(operation, sliceKey);
  }
  for (const operation of data.excludedOperations)
    register(operation, undefined);

  const flows = new Map();
  for (const flow of plan.data.flows) {
    if (
      !flow.id ||
      flows.has(flow.id) ||
      !Array.isArray(flow.steps) ||
      !flow.steps.length
    )
      throw new Error(`Invalid or empty acceptance flow: ${flow.id}`);
    flows.set(flow.id, {
      origin: flow.origin,
      steps: new Map(flow.steps.map((step) => [step.occurrenceId, step])),
    });
  }
  const reads = new Set();
  for (const read of resources.data.reads) {
    const binding = operations.get(read.routeId);
    if (
      binding?.operation.method !== 'GET' ||
      binding.operation.operationId !== read.operationId ||
      binding.operation.pointer !== read.pointer ||
      binding.sliceKey !== read.sliceKey ||
      reads.has(read.routeId) ||
      !Array.isArray(read.allowedRoles) ||
      !Array.isArray(read.occurrences) ||
      !Array.isArray(read.derivedChecks)
    )
      throw new Error(`Invalid domain read binding: ${read.routeId}`);
    reads.add(read.routeId);
    for (const [references, authored] of [
      [read.occurrences, true],
      [read.derivedChecks, false],
    ]) {
      for (const { flowId, occurrenceId } of references) {
        const flow = flows.get(flowId);
        const step = flow?.steps.get(occurrenceId);
        if (
          step?.route?.id !== read.routeId ||
          step.route.operationId !== read.operationId ||
          (flow.origin === 'authored') !== authored
        )
          throw new Error(
            `Invalid domain read occurrence: ${flowId}/${occurrenceId}`,
          );
      }
    }
  }

  const bruno = data.products?.['bruno.collection'];
  const requests = Object.entries(bruno?.files ?? {}).filter(
    ([file]) =>
      file.endsWith('.bru') &&
      !file.endsWith('/folder.bru') &&
      !file.startsWith('environments/') &&
      file !== 'collection.bru',
  );
  if (bruno?.base !== 'acceptance-root' || !requests.length)
    throw new Error('Expected published Bruno requests');
  for (const [file, expected] of requests) {
    if (
      file.includes('\\') ||
      file.split('/').some((part) => !part || part === '.' || part === '..') ||
      !isDigest(expected)
    )
      throw new Error(`Invalid Bruno request path or digest: ${file}`);
    const bytes = await readFile(join(root, 'acceptance', file));
    if (digest(bytes) !== expected)
      throw drift(`Published asset digest differs: acceptance/${file}`);
    if (!bytes.toString('utf8').trim())
      throw new Error(`Empty Bruno request: ${file}`);
  }
  return {
    reads: reads.size,
    flows: flows.size,
    brunoRequests: requests.length,
  };
}
