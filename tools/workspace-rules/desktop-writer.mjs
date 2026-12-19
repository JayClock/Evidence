import { isBuiltin } from 'node:module';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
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
export function checkSource(file, source) {
  const protocol = file.startsWith('libs/evidence-protocol/');
  const native = file.startsWith('libs/desktop/services/');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  function checkModule(name) {
    if (protocol) {
      if (isBuiltin(name) || name.startsWith('node:'))
        reject(file, 'Node builtin in protocol');
      return;
    }
    if (
      name === '@evidence/model-session/contracts' ||
      (name === '@evidence/mcp' && native)
    )
      reject(file, 'use only public view and bridge contracts');
    if (name === '@evidence/runtime/native' && native) return;
    if (
      /^@evidence[/](?:runtime|delivery-pipeline|sensors)(?:[/]|$)|(?:^|[/])evidence-(?:runtime|delivery-pipeline|model-session)[/]/.test(
        name,
      )
    )
      reject(file, 'forbidden workspace implementation ' + name);
    if (name === '@evidence/model-io' && !native)
      reject(file, 'direct model I/O');
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.isTypeOnly || node.importClause?.isTypeOnly) return;
      const name = node.moduleSpecifier?.text;
      if (name) {
        checkModule(name);
        if (
          !protocol &&
          ['@evidence/model-session', '@evidence/model-io'].includes(name) &&
          ((ts.isExportDeclaration(node) && !node.exportClause) ||
            node.importClause?.namedBindings?.kind ===
              ts.SyntaxKind.NamespaceImport)
        )
          reject(file, 'unbounded model import');
      }
    }
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText(tree) === 'require')
    ) {
      const arg = node.arguments[0];
      if (!arg || !ts.isStringLiteralLike(arg))
        reject(file, 'unresolved dynamic module');
      checkModule(arg.text);
      if (
        !protocol &&
        ['@evidence/model-session', '@evidence/model-io'].includes(arg.text)
      )
        reject(file, 'dynamic model module');
    }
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
        !(
          file.endsWith('/mcpRegistration.ts') && node.text === '--mcp-stdio'
        ) &&
        !(file.endsWith('/main/main.ts') && node.text === 'headless.js')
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
