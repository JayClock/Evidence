import { readPublishedProjection } from '@evidence-poc/evidence-api';
import { loadStubContracts } from '../runner/stubs/loadStubContracts.js';
import { startContractStubs } from '../runner/stubs/stubServer.js';

/** Starts the aggregate API on loopback with route-derived roles for schema tests. */
export async function startLocalFuzzStub(workspaceRoot: string) {
  const { routes, modelId, hypermediaFormat } =
    readPublishedProjection(workspaceRoot);
  const contexts = [...new Set(routes.map(({ contextRef }) => contextRef))];
  const [first] = contexts;
  if (first === undefined)
    throw new Error(`No released operations in ${workspaceRoot}.`);
  const contracts = await loadStubContracts(
    workspaceRoot,
    contexts,
    modelId,
    hypermediaFormat,
  );
  const stub = await startContractStubs(
    contracts,
    { id: 'contract-fuzz', origin: 'authored', domainSeeds: [], steps: [] },
    undefined,
    undefined,
    { defaultTestRole: true, mountAggregate: true },
  );
  return { targetUrl: stub.address(first, '', '').origin, close: stub.close };
}
