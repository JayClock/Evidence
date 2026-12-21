import { isBuiltin } from 'node:module';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, relative, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
const reject = (file, reason) => {
  throw Error(file + ': ' + reason);
};
const writers = new Set([
  'MODEL_OPERATORS',
  'executeOperator',
  'createInProcessMcpSession',
  'deleteStoryWithCascadeMutator',
  'createModelSession',
  'applyModelPatches',
  'applyCommittedTurn',
  'applyCommittedTransaction',
  'prepareCommittedTransaction',
  'reloadDocument',
  'createRuntimeHost',
  'openEditorSession',
  'commitModelDirectory',
  'writeModelDirectory',
  'createAgentRuntime',
  'createRuntimeMcpSession',
  'syncDesktopArtifacts',
  'scaffoldWorkspace',
]);
const nativeRoot = 'libs/desktop/native/src/';
const catalog = 'projects/projectCatalog.ts';
const registration = 'mcp/clientRegistration.ts';
const launchResolver = 'ai/acp/launchResolver.ts';
const executableProbeImports = {
  'node:fs': ['constants'],
  'node:fs/promises': ['access', 'stat'],
};
const runtimeAccess = {
  'config/index.ts': ['createLocalConfig'],
  [catalog]: ['createStarterModels', 'isDraft'],
  'ai/aiConfiguration.ts': [
    'AgentLaunchUnavailableError',
    'AgentLaunchSelection',
  ],
};
const modelAccess = {
  [catalog]: ['modelDirectoryExists', 'workspacePaths'],
  'projects/index.ts': [
    'offlineDocumentationPolicy',
    'readPublishedDocumentation',
  ],
  [registration]: ['readRegularFile', 'writeFileAtomically'],
};
const normalize = (file) => file.replaceAll(String.fromCharCode(92), '/');
function namedMembers(node) {
  const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
  const bindings = clause?.namedBindings ?? node.exportClause;
  if (
    clause?.name ||
    !bindings ||
    !(ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
  )
    return [];
  return bindings.elements.map(
    (member) => (member.propertyName ?? member.name).text,
  );
}
export function checkSource(file, source) {
  file = posix.normalize(normalize(file));
  const protocol = file.startsWith('libs/evidence-protocol/');
  const main = file.startsWith('apps/desktop/src/main/');
  const native = file.startsWith(nativeRoot)
    ? file.slice(nativeRoot.length)
    : undefined;
  const area = native?.split('/')[0];
  const acp = native?.startsWith('ai/acp/');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  function checkModule(specifier, node, typeOnly = false) {
    const name = normalize(specifier);
    const target = name.startsWith('.')
      ? posix.join(posix.dirname(file), name)
      : name;
    const members = namedMembers(node);
    function requireNames(allowed) {
      if (
        !members.length ||
        members.some((member) => !allowed?.includes(member))
      )
        reject(file, 'unauthorized member of ' + name);
    }
    if (/^@evidence[/]desktop-native(?:[/]|$)/.test(name)) {
      if (
        !main ||
        !/^@evidence[/]desktop-native[/](projects|config|mcp|ai)$/.test(name) ||
        !members.length
      )
        reject(
          file,
          'Native entry restricted to named imports in desktop main',
        );
      return;
    }
    if (/(?:^|[/])desktop[/]native(?:[/]|$)/.test(target)) {
      const dest = target.slice(nativeRoot.length);
      if (
        !native ||
        !target.startsWith(nativeRoot) ||
        (!dest.startsWith(area + '/') &&
          !(['projects', 'ai'].includes(area) && dest === 'config/index.js'))
      )
        reject(file, 'private Native module ' + name);
      if (dest === 'config/index.js') requireNames(['createLocalConfig']);
      return;
    }
    if (protocol) {
      if (!typeOnly && (isBuiltin(name) || name.startsWith('node:')))
        reject(file, 'Node builtin in protocol');
      return;
    }
    if (native && name.startsWith('.'))
      reject(file, 'relative import outside Native');
    if (
      native &&
      native !== registration &&
      /^(?:node:)?fs(?:[/]|$)/.test(name)
    ) {
      if (native !== launchResolver || !ts.isImportDeclaration(node))
        reject(file, 'direct filesystem access');
      requireNames(executableProbeImports[specifier]);
    }
    if (acp && /^(?:node:)?module$/.test(name))
      reject(file, 'use named imports for ACP executable detection');
    if (main && name === '@evidence/runtime/rpc') {
      requireNames(['createRuntimeRpcClient', 'RuntimeEvent']);
      return;
    }
    if (name === '@evidence/runtime/native') {
      requireNames(runtimeAccess[native]);
      return;
    }
    if (/^@evidence[/]model-io(?:[/]|$)/.test(name)) {
      if (name !== '@evidence/model-io' || !native)
        reject(file, 'direct model I/O');
      requireNames(modelAccess[native]);
      return;
    }
    if (
      native &&
      /^@evidence[/]mcp(?:[/]|$)/.test(name) &&
      (area !== 'mcp' || name !== '@evidence/mcp/bridge' || !members.length)
    )
      reject(file, 'use only public bridge contracts');
    if (native && /^@evidence[/]agent(?:[/]|$)/.test(name)) {
      if (name !== '@evidence/agent') reject(file, 'private Agent module');
      requireNames(
        native === 'ai/aiConfiguration.ts'
          ? [
              'AI_HARNESS_CONFIG_ENV',
              'createIsolatedPiModelRuntime',
              'PI_AGENT_DIR_ENV',
              'testAcpHandshake',
              'BuiltinPiLaunchConfig',
            ]
          : native === launchResolver
            ? ['AcpLaunchSpec']
            : [],
      );
    }
    if (
      /^(?:@evidence[/](?:runtime|delivery-pipeline|sensors)(?:[/]|$))|(?:^|[/])evidence-(?:runtime|delivery-pipeline|model-session|model-io|mcp)[/]/.test(
        target,
      )
    )
      reject(file, 'forbidden workspace implementation ' + name);
    if (typeOnly) return;
    if (name === '@evidence/model-session/contracts')
      reject(file, 'use only public view and bridge contracts');
    if (
      (native && /^@evidence[/]model-session(?:[/]|$)/.test(name)) ||
      (name === '@evidence/model-session' && !members.length)
    )
      reject(file, 'unbounded model import');
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const typeOnly = node.isTypeOnly || node.importClause?.isTypeOnly;
      if (node.moduleSpecifier)
        checkModule(node.moduleSpecifier.text, node, typeOnly);
      if (typeOnly) return;
    }
    if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteralLike(node.argument.literal)
    )
      checkModule(node.argument.literal.text, node, true);
    if (ts.isExternalModuleReference(node))
      checkModule(node.expression.text, node);
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText(tree) === 'require')
    ) {
      const arg = node.arguments[0];
      if (!arg || !ts.isStringLiteralLike(arg))
        reject(file, 'unresolved dynamic module');
      checkModule(arg.text, node);
    }
    if (
      acp &&
      (node.kind === ts.SyntaxKind.ImportKeyword ||
        ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) &&
          (node.text === 'require' || node.text === 'getBuiltinModule')))
    )
      reject(file, 'use named imports for ACP executable detection');
    if (!protocol) {
      if (
        (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) &&
        writers.has(node.text)
      )
        reject(file, 'desktop mutation ' + node.text);
      if (
        ts.isStringLiteralLike(node) &&
        /^(?:evidence:(?:agent|sensor|story|delivery|chain-debug):|commit_model_patch$|--acp-builtin$|--mcp-stdio$|headless[.]js$)/.test(
          node.text,
        ) &&
        !(native === registration && node.text === '--mcp-stdio') &&
        !(
          file === 'apps/desktop/src/main/main.ts' &&
          node.text === 'headless.js'
        )
      )
        reject(file, 'retired desktop channel or launcher');
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}
export function checkInstall(root, projects, seen = new Set()) {
  if (seen.has(root)) return;
  seen.add(root);
  const pkg = projects.get(root);
  if (!pkg) throw Error('Unknown project ' + root);
  for (const dep of Object.keys({
    ...pkg.dependencies,
    ...pkg.optionalDependencies,
    ...pkg.peerDependencies,
  })) {
    if (
      ['electron', 'react', 'react-dom', '@evidence/evals'].includes(dep) ||
      dep.startsWith('@evidence/desktop')
    )
      reject(root, 'invalid installation edge ' + dep);
    if (projects.has(dep)) checkInstall(dep, projects, seen);
  }
}
function run() {
  for (const dir of [
    ...readdirSync('libs/desktop')
      .map((child) => join('libs/desktop', child, 'src'))
      .filter(existsSync),
    'apps/desktop/src',
    'libs/evidence-protocol/src',
  ]) {
    for (const f of readdirSync(dir, {
      recursive: true,
      withFileTypes: true,
    })) {
      const file = relative(process.cwd(), join(f.parentPath, f.name))
        .split(String.fromCharCode(92))
        .join('/');
      if (
        !f.isFile() ||
        !file.includes('/src/') ||
        file.includes('/testing/') ||
        /[.](?:spec|test)[.]/.test(f.name) ||
        !/[.](?:tsx?|m?[jc]s)$/.test(f.name) ||
        file.includes('/node_modules/') ||
        file.includes('/dist/')
      )
        continue;
      checkSource(file, readFileSync(file, 'utf8'));
    }
  }
  for (const name of [
    'headless',
    'storyIpc',
    'chainDebugIpc',
    'agentIpcHandlers',
    'deliveryIpc',
    'agentEventReplay',
  ])
    if (existsSync('apps/desktop/src/main/' + name + '.ts'))
      reject(name, 'retired entry');
  const projects = new Map();
  for (const dir of ['apps', 'libs', 'libs/desktop'])
    for (const child of readdirSync(dir)) {
      const file = join(dir, child, 'package.json');
      if (!existsSync(file)) continue;
      const pkg = JSON.parse(readFileSync(file, 'utf8'));
      projects.set(pkg.name, pkg);
    }
  for (const root of [
    '@evidence/cli',
    '@evidence/runtime',
    '@evidence/protocol',
  ])
    checkInstall(root, projects);
  console.log('Desktop writer and CLI installation boundaries verified');
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
