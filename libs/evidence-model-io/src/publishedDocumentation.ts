import path from 'node:path';
import { digestBytes, isRecord } from '@evidence/schema';
import { readWorkspaceFile, workspacePaths } from './workspaceFiles.js';

export const offlineDocumentationPolicy =
  "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";

export const offlineDocumentationFiles = [
  'index.html',
  'reference.js',
  'scalar.js',
  'scalar.LICENSE.txt',
] as const;

type DocumentationName = (typeof offlineDocumentationFiles)[number];

// Inline the exact release bytes so a copied directory works under file://.
// Escaping '<' also prevents a contract literal from ending the script element.
export function offlineDocumentationPage(openapi: string) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${offlineDocumentationPolicy}">
<meta name="referrer" content="no-referrer">
<title>Published API reference</title>
<link rel="icon" href="data:,">
<script defer src="./scalar.js"></script>
<script defer src="./reference.js"></script>
</head>
<body>
<p id="publication" role="status" hidden></p>
<main id="reference" aria-label="Published API reference"></main>
<noscript>Enable JavaScript to view the local API reference.</noscript>
<script type="application/json" id="openapi">${openapi.replaceAll('<', '\\u003c')}</script>
</body>
</html>
`;
}

const isDigest = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

export function readOfflineDocumentationDigests(value: unknown) {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== offlineDocumentationFiles.length ||
    !offlineDocumentationFiles.every(
      (name) => Object.hasOwn(value, name) && isDigest(value[name]),
    )
  )
    return undefined;
  return value as Readonly<Record<DocumentationName, string>>;
}

export interface PublishedDocumentationTarget {
  operationId: string;
  method: string;
  path: string;
  modelDigest: string;
  openApiDigest: string;
}

/** Capture one verified generation. The viewer serves these bytes without reopening the tree. */
export function readPublishedDocumentation(
  root: string,
  target: PublishedDocumentationTarget,
) {
  const { release, documentation, manifest } = workspacePaths(root);
  const statusFile = path.join(release, 'delivery-status.json');
  const statusBytes = readWorkspaceFile(root, statusFile);
  const status: unknown =
    statusBytes && JSON.parse(statusBytes.toString('utf8'));
  const expected =
    isRecord(status) && readOfflineDocumentationDigests(status.documentation);
  if (!isRecord(status) || !expected)
    throw Error('未找到完整的已发布离线 API 文档。');
  const modelBytes = readWorkspaceFile(root, manifest);
  const model: unknown = modelBytes && JSON.parse(modelBytes.toString('utf8'));
  const contractBytes = readWorkspaceFile(
    root,
    path.join(release, 'openapi.json'),
  );
  const contractDigest = contractBytes && digestBytes(contractBytes);
  if (
    !isRecord(model) ||
    typeof model.id !== 'string' ||
    status.modelId !== model.id ||
    status.status !== 'synced' ||
    typeof status.modelDigest !== 'string' ||
    !/^sha256:[0-9a-f]{64}$/.test(status.modelDigest) ||
    !isRecord(status.outputs) ||
    !contractBytes ||
    contractDigest !== status.outputs['openapi.json']
  )
    throw Error('离线 API 文档的发布来源无法确认。');
  const openapi: unknown = JSON.parse(contractBytes.toString('utf8'));
  const paths = isRecord(openapi) && openapi.paths;
  const item =
    isRecord(paths) && Object.hasOwn(paths, target.path) && paths[target.path];
  const method = target.method.toLowerCase();
  const operation =
    isRecord(item) && Object.hasOwn(item, method) && item[method];
  if (!isRecord(operation) || operation.operationId !== target.operationId)
    throw Error('已发布版本没有所选操作。');

  const changed = '离线 API 文档缺失、已修改或正在切换版本。';
  const files = new Map<string, Buffer>();
  for (const name of offlineDocumentationFiles) {
    const bytes = readWorkspaceFile(root, path.join(documentation, name));
    if (!bytes || digestBytes(bytes) !== expected[name]) throw Error(changed);
    files.set(name, bytes);
  }
  if (
    !files
      .get('index.html')
      ?.equals(
        Buffer.from(offlineDocumentationPage(contractBytes.toString('utf8'))),
      )
  )
    throw Error('离线 API 文档与已发布 OpenAPI 不一致。');
  if (!statusBytes || !readWorkspaceFile(root, statusFile)?.equals(statusBytes))
    throw Error(changed);
  return {
    files,
    matchesCurrentModel:
      status.modelDigest === target.modelDigest &&
      contractDigest === target.openApiDigest,
  };
}
