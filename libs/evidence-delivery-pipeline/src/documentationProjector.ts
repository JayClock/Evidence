import { fileURLToPath, URL as NodeURL } from 'node:url';
import { digestBytes } from '@evidence/schema';
import {
  offlineDocumentationFiles,
  offlineDocumentationPage,
  readRegularFile,
} from '@evidence/model-io';
import scalarAssets from './scalarAssets.json' with { type: 'json' };

export type DocumentationFiles = Readonly<Record<string, string>>;
export type DocumentationProjector = (
  validatedOpenApi: string,
) => DocumentationFiles;

const bootstrap = `
const root = document.getElementById('reference');
const params = new URLSearchParams(location.search);
const openapi = JSON.parse(document.getElementById('openapi').textContent);
const slug = (value) => encodeURIComponent(value).replaceAll('~', '%7E').replaceAll('%', '~');
const tagSlug = ({ name }) => slug(name);
const operationSlug = ({ operationId, method, path }) =>
  'operation-' + slug(operationId ?? method + path);
const note = document.getElementById('publication');
if (params.get('version') === 'published') {
  note.hidden = false;
  note.textContent = '正在查看已发布版本。当前模型与此版本不同。';
}
// Start Scalar at its own route so it can expand a collapsed tag and render
// a lazy operation without waiting for either to appear in the sidebar DOM.
const operationId = params.get('operation');
if (operationId && !location.hash) {
  for (const pathItem of Object.values(openapi.paths ?? {})) {
    const operation = Object.values(pathItem).find((item) => item?.operationId === operationId);
    if (!operation) continue;
    const tag = operation.tags?.[0];
    const prefix = tag ? 'tag/' + tagSlug({ name: tag }) + '/' : '';
    history.replaceState(history.state, '', '#' + prefix + operationSlug({ operationId }));
    break;
  }
}
if (typeof globalThis.Scalar?.createApiReference !== 'function') {
  root.textContent = 'The local Scalar renderer could not be loaded.';
} else {
  Scalar.createApiReference(root, {
    content: openapi,
    hideTestRequestButton: true,
    hideClientButton: true,
    hideOpenInAiLinks: true,
    agent: { disabled: true },
    showDeveloperTools: 'never',
    telemetry: false,
    withDefaultFonts: false,
    generateTagSlug: tagSlug,
    generateOperationSlug: operationSlug,
  });
}

function keepLocal(event) {
  const link = event.target.closest?.('a[href]');
  if (link && !link.getAttribute('href').startsWith('#')) event.preventDefault();
}
document.addEventListener('click', keepLocal, true);
document.addEventListener('auxclick', keepLocal, true);
`;

export function createScalarDocumentationProjector(
  directory = new NodeURL('../scalar/', import.meta.url),
): DocumentationProjector {
  return (openapi) => {
    const resources = Object.entries(scalarAssets.files).map(
      ([name, digest]) => {
        let bytes: Buffer;
        try {
          const resource = readRegularFile(
            fileURLToPath(new NodeURL(name, directory)),
          );
          if (!resource)
            throw Error(`DOCUMENTATION_ASSETS_MISSING: Scalar ${name}`);
          bytes = resource;
        } catch (cause) {
          throw new Error(`DOCUMENTATION_ASSETS_MISSING: Scalar ${name}`, {
            cause,
          });
        }
        if (digestBytes(bytes) !== digest)
          throw new Error(`DOCUMENTATION_ASSET_INTEGRITY: Scalar ${name}`);
        return [name, bytes.toString('utf8')] as const;
      },
    );
    return {
      ...Object.fromEntries(resources),
      'index.html': offlineDocumentationPage(openapi),
      'reference.js': bootstrap,
    };
  };
}

export function documentationDigests(files: DocumentationFiles) {
  if (
    Object.keys(files).length !== offlineDocumentationFiles.length ||
    !offlineDocumentationFiles.every(
      (name) => Object.hasOwn(files, name) && files[name]?.length,
    )
  )
    throw Error(
      'DOCUMENTATION_OUTPUT_MISSING: incomplete offline documentation',
    );
  return Object.fromEntries(
    offlineDocumentationFiles.map((name) => [name, digestBytes(files[name]!)]),
  );
}
