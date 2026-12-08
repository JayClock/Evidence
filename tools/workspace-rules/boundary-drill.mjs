#!/usr/bin/env node
/**
 * Prove that the boundary rules still reject what they are for.
 *
 * A lint rule that passes is not evidence: it passes just as well when its
 * tag was renamed, its constraint dropped, or the project it guards moved.
 * Each case below writes one violation that a rule must refuse, runs the
 * project's lint target uncached, and fails the drill if that lint succeeds.
 *
 * The files are temporary and removed in `finally`, so the tree is left
 * exactly as it was found.
 *
 *   node tools/workspace-rules/boundary-drill.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import baseConfig from '../../eslint.config.mjs';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

/**
 * `project` owns `file`; `body` is the whole probe; `expects`
 * is a fragment of the message that must appear in the failed lint output.
 */
const CASES = [
  {
    name: 'a production app reaching offline evaluations',
    project: 'cli',
    file: 'apps/cli/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-evals';\n",
    expects: 'A project tagged with "scope:cli" can not depend on libs',
  },
  {
    name: 'renderer using a native select',
    project: 'desktop',
    file: 'apps/desktop/src/renderer/__boundary-drill.tsx',
    body: 'export const Field = () => <select />;\n',
    expects: 'Use Select from @evidence-poc/desktop-ui-kit',
  },
  {
    name: 'feature using a hard-coded Tailwind color in a class template',
    project: 'desktop-feature-story',
    file: 'libs/desktop/feature-story/src/__boundary-drill.tsx',
    body: 'export const color = (extra: string) => `${extra} hover:bg-[#fedcba]`;\n',
    expects: 'Use a desktop theme token for Tailwind colors',
  },
  {
    name: 'a feature test importing a private model mutation',
    project: 'desktop-feature-story',
    file: 'libs/desktop/feature-story/src/__boundary-drill.spec.ts',
    body: "export { deleteStory } from '@evidence-poc/evidence-model-session/src/mutations/storyMutations';\n",
    expects: 'Use the public model package API',
  },
  {
    name: 'the renderer reaching the operator executor directly',
    project: 'desktop',
    file: 'apps/desktop/src/renderer/__boundary-drill.ts',
    body: "import { executeOperator } from '@evidence-poc/evidence-model-session';\n\nexport const drill = executeOperator;\n",
    expects: 'Route editor writes through session.dispatch',
  },
  {
    name: 'a feature test calling a retired raw write method',
    project: 'desktop-feature-story',
    file: 'libs/desktop/feature-story/src/__boundary-drill.spec.ts',
    body: "export const edit = (session: { applyPatchBatch: () => void }) => session['applyPatchBatch']();\n",
    expects: 'Use session.dispatch with a typed operator command',
  },
  {
    name: 'a feature using a reload to write model content',
    project: 'desktop-feature-story',
    file: 'libs/desktop/feature-story/src/__boundary-drill.ts',
    body: 'export const edit = (session: { reloadDocument: () => void }) => session.reloadDocument();\n',
    expects:
      'The editor session and live model bridge adopt external documents',
  },
  {
    name: 'a feature reaching a sibling feature',
    project: 'desktop-feature-ledger',
    file: 'libs/desktop/feature-ledger/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/desktop-feature-canvas';\n",
    expects: 'A project tagged with "layer:feature" can only depend on libs',
  },
  {
    name: 'API projection opening files directly',
    project: 'evidence-api',
    file: 'libs/evidence-api/src/__boundary-drill.ts',
    body: "export { readFile } from 'node:fs/promises';\n",
    expects: 'Route filesystem I/O through @evidence-poc/evidence-model-io',
  },
  {
    name: 'acceptance reading workspace files directly',
    project: 'evidence-acceptance',
    file: 'libs/evidence-acceptance/src/__boundary-drill.ts',
    body: "export const read = () => import('node:fs/promises');\n",
    expects: 'Route filesystem I/O through @evidence-poc/evidence-model-io',
  },
  {
    name: 'CLI reading workspace files directly',
    project: 'cli',
    file: 'apps/cli/src/__boundary-drill.ts',
    body: "export { readFileSync } from 'fs';\n",
    expects: 'Route filesystem I/O through @evidence-poc/evidence-model-io',
  },
  {
    name: 'desktop main value-importing the domain graph',
    project: 'desktop',
    file: 'apps/desktop/src/main/__boundary-drill.ts',
    body: "import { createDomainGraph } from '@evidence-poc/evidence-model-core';\nexport const drill = createDomainGraph;\n",
    expects:
      'Compose model transactions, validation and delivery through desktop-services or evidence-agent',
  },
  {
    name: 'desktop main dynamically importing a lower engine',
    project: 'desktop',
    file: 'apps/desktop/src/main/__boundary-drill.ts',
    body: "export const load = () => import('@evidence-poc/evidence-model-core');\n",
    expects:
      'Compose model transactions, validation and delivery through desktop-services or evidence-agent',
  },
  {
    name: 'desktop IPC contracts value-importing the domain graph',
    project: 'desktop-contracts',
    file: 'libs/desktop/contracts/src/__boundary-drill.ts',
    body: "import { createDomainGraph } from '@evidence-poc/evidence-model-core';\nexport const drill = createDomainGraph;\n",
    expects: 'Desktop contracts may import engine types only',
  },
  ...[
    'fulfillment',
    'model-session',
    'acceptance-compiler',
    'delivery-pipeline',
  ].flatMap((engine) => [
    {
      name: `desktop main dynamically importing ${engine}`,
      project: 'desktop',
      file: 'apps/desktop/src/main/__boundary-drill.ts',
      body: `export const load = () => import('@evidence-poc/evidence-${engine}');\n`,
      expects:
        'Compose model transactions, validation and delivery through desktop-services or evidence-agent',
    },
    {
      name: `desktop IPC contracts value-importing ${engine}`,
      project: 'desktop-contracts',
      file: 'libs/desktop/contracts/src/__boundary-drill.ts',
      body: `export * from '@evidence-poc/evidence-${engine}';\n`,
      expects: 'Desktop contracts may import engine types only',
    },
  ]),
  {
    name: 'desktop IPC contracts importing a schema-layer model constructor',
    project: 'desktop-contracts',
    file: 'libs/desktop/contracts/src/__boundary-drill.ts',
    body: "export { createEmptyDomainModel } from '@evidence-poc/evidence-schema';\n",
    expects:
      'Use only schemas and validation guards from evidence-schema in IPC contracts',
  },
  ...[
    ['evidence-delivery-pipeline', 'libs/evidence-delivery-pipeline'],
    ['evidence-agent', 'libs/evidence-agent'],
    ['evidence-sensors', 'libs/evidence-sensors'],
    ['evidence-mcp', 'libs/evidence-mcp'],
    ['desktop-services', 'libs/desktop/services'],
  ].map(([project, directory]) => ({
    name: `${project} reading workspace files directly`,
    project,
    file: `${directory}/src/__boundary-drill.ts`,
    body: "export { readFile } from 'node:fs/promises';\n",
    expects: 'Route filesystem I/O through @evidence-poc/evidence-model-io',
  })),
  {
    name: 'a library importing the retired canonical JSON package',
    project: 'evidence-acceptance',
    file: 'libs/evidence-acceptance/src/__boundary-drill.ts',
    body: "export { default as canonical } from 'canonicalize';\n",
    expects: 'Use compactCanonicalJson from @evidence-poc/evidence-schema',
  },
  {
    name: 'API projection reaching the acceptance runtime',
    project: 'evidence-api',
    file: 'libs/evidence-api/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-acceptance';\n",
    expects:
      'Circular dependency between "evidence-api" and "evidence-acceptance"',
  },
  {
    name: 'the acceptance runtime depending on the delivery pipeline',
    project: 'evidence-acceptance',
    file: 'libs/evidence-acceptance/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-delivery-pipeline';\n",
    ignoreCycleTo: 'evidence-delivery-pipeline',
    expects: 'A project tagged with "scope:acceptance" can not depend on libs',
  },
  {
    name: 'the acceptance compiler depending on the acceptance runtime',
    project: 'evidence-acceptance-compiler',
    file: 'libs/evidence-acceptance-compiler/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-acceptance';\n",
    ignoreCycleTo: 'evidence-acceptance',
    expects: 'A project tagged with "layer:projection" can only depend on libs',
  },
  ...[
    ['node:fs/promises', 'The acceptance compiler must be browser-safe'],
    [
      '@evidence-poc/evidence-api',
      'Import only @evidence-poc/evidence-api/delivery',
    ],
  ].map(([entry, expects]) => ({
    name: `the acceptance compiler importing ${entry}`,
    project: 'evidence-acceptance-compiler',
    file: 'libs/evidence-acceptance-compiler/src/__boundary-drill.ts',
    body: `export * from '${entry}';\n`,
    expects,
  })),
  ...['evidence-acceptance', 'evidence-delivery-pipeline'].map((entry) => ({
    name: `a browser feature importing ${entry}`,
    project: 'desktop-feature-delivery',
    file: 'libs/desktop/feature-delivery/src/__boundary-drill.ts',
    body: `export * from '@evidence-poc/${entry}';\n`,
    expects: `'@evidence-poc/${entry}' import is restricted`,
  })),
  {
    name: 'MCP model tools reaching private model mutations',
    project: 'evidence-mcp',
    file: 'libs/evidence-mcp/src/server/__boundary-drill.ts',
    body: "export { deleteStory } from '@evidence-poc/evidence-model-session/src/mutations/storyMutations';\n",
    expects: 'Use the public model package API',
  },
  {
    name: 'a domain library reaching a projection',
    project: 'evidence-canvas-interaction',
    file: 'libs/evidence-canvas-interaction/src/__boundary-drill.ts',
    body: "export { fieldFor } from '@evidence-poc/evidence-api/delivery';\n",
    expects: 'A project tagged with "layer:domain" can only depend on libs',
  },
  {
    name: 'a browser library reaching a Node-only library',
    project: 'desktop-feature-canvas',
    file: 'libs/desktop/feature-canvas/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-evals';\n",
    expects:
      'A project tagged with "platform:browser" can only depend on libs tagged',
  },
  {
    name: 'a browser library importing a Node builtin',
    project: 'desktop-ui-kit',
    file: 'libs/desktop/ui-kit/src/__boundary-drill.ts',
    body: "import fs from 'node:fs';\n\nexport const drill = fs;\n",
    expects: "'node:fs' import is restricted from being used by a pattern",
  },
  {
    name: 'chat presentation importing the modeling agent feature',
    project: 'desktop-ui-chat',
    file: 'libs/desktop/ui-chat/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/desktop-feature-agent';\n",
    expects:
      'Circular dependency between "desktop-ui-chat" and "desktop-feature-agent"',
  },
  {
    name: 'a browser feature importing the Node sensors library',
    project: 'desktop-feature-diagnostics',
    file: 'libs/desktop/feature-diagnostics/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-sensors';\n",
    expects:
      'A project tagged with "platform:browser" can only depend on libs tagged',
  },
  {
    name: 'the renderer importing the Node sensors library',
    project: 'desktop',
    file: 'apps/desktop/src/renderer/__boundary-drill.ts',
    body: "export { createSensorsEngine } from '@evidence-poc/evidence-sensors';\n",
    expects: 'Run sensors through desktop-services over IPC',
  },
  {
    name: 'desktop main dynamically importing the sensors engine',
    project: 'desktop',
    file: 'apps/desktop/src/main/__boundary-drill.ts',
    body: "export const load = () => import('@evidence-poc/evidence-sensors');\n",
    expects:
      'Compose model transactions, validation and delivery through desktop-services or evidence-agent',
  },
  {
    name: 'desktop contracts importing the sensors engine',
    project: 'desktop-contracts',
    file: 'libs/desktop/contracts/src/__boundary-drill.ts',
    body: "export { createSensorsEngine } from '@evidence-poc/evidence-sensors';\n",
    expects: 'Desktop contracts may import engine types only',
  },
  {
    name: 'the sensors engine depending on the agent runtime',
    project: 'evidence-sensors',
    file: 'libs/evidence-sensors/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-agent';\n",
    expects: 'A project tagged with "scope:sensors" can not depend on libs',
  },
  {
    name: 'the agent runtime depending on the sensors engine',
    project: 'evidence-agent',
    file: 'libs/evidence-agent/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-sensors';\n",
    expects: 'A project tagged with "scope:agent" can not depend on libs',
  },
  {
    name: 'a main-process service depending on renderer controls',
    project: 'desktop-services',
    file: 'libs/desktop/services/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/desktop-ui-kit';\n",
    expects: 'A project tagged with "layer:service" can only depend on libs',
  },
  {
    name: 'model core reaching the ingestion adapter',
    project: 'evidence-model-core',
    file: 'libs/evidence-model-core/src/__boundary-drill.ts',
    body: "export { parseBlueprint } from '@evidence-poc/evidence-ingestion';\n",
    expects: 'A project tagged with "scope:model" can not depend on libs',
  },
  ...[
    ['model-core', 'fulfillment'],
    ['model-core', 'model-session'],
    ['fulfillment', 'model-session'],
  ].map(([source, target]) => ({
    name: `${source} depending on ${target}`,
    project: `evidence-${source}`,
    file: `libs/evidence-${source}/src/__boundary-drill.ts`,
    body: `export * from '@evidence-poc/evidence-${target}';\n`,
    expects: 'Model dependencies flow from session to fulfillment to core',
  })),
  {
    name: 'fulfillment reading files instead of consuming an in-memory model',
    project: 'evidence-fulfillment',
    file: 'libs/evidence-fulfillment/src/__boundary-drill.ts',
    body: "export { readFile } from 'node:fs/promises';\n",
    expects: 'Route filesystem I/O through @evidence-poc/evidence-model-io',
  },
  {
    name: 'one business context reading another',
    project: 'evidence-agent',
    file: 'libs/evidence-agent/src/__boundary-drill.ts',
    body: "export * from '@evidence-poc/evidence-mcp';\n",
    expects: 'A project tagged with "scope:agent" can not depend on libs',
  },
];

const log = (message) => process.stderr.write(`[boundary-drill] ${message}\n`);

const lint = (project) => {
  try {
    const output = execFileSync(
      'pnpm',
      ['nx', 'lint', project, '--skip-nx-cache'],
      { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' },
    );
    return { failed: false, output };
  } catch (error) {
    return {
      failed: true,
      output: `${error.stdout ?? ''}${error.stderr ?? ''}`,
    };
  }
};

async function lintWithoutCycle({ project, ignoreCycleTo, file }, absolute) {
  // Nx returns after finding a cycle. Ignore just this pair for the probe so
  // the dependency constraint still has to reject the edge independently.
  const rule = '@nx/enforce-module-boundaries';
  const [severity, options] = baseConfig.find(({ rules }) => rules?.[rule])
    .rules[rule];
  const cwd = path.resolve(ROOT, file, '../..');
  const eslint = new ESLint({
    cwd,
    overrideConfig: {
      rules: {
        [rule]: [
          severity,
          {
            ...options,
            ignoredCircularDependencies: [[project, ignoreCycleTo]],
          },
        ],
      },
    },
  });
  const results = await eslint.lintFiles([absolute]);
  return {
    failed: results.some(({ errorCount }) => errorCount > 0),
    output: (await eslint.loadFormatter()).format(results),
  };
}

let failures = 0;

for (const drillCase of CASES) {
  const absolute = path.join(ROOT, drillCase.file);
  mkdirSync(path.dirname(absolute), { recursive: true });
  writeFileSync(absolute, drillCase.body, 'utf8');

  let result;
  try {
    result = drillCase.ignoreCycleTo
      ? await lintWithoutCycle(drillCase, absolute)
      : lint(drillCase.project);
  } finally {
    rmSync(absolute, { force: true });
  }

  if (!result.failed) {
    failures += 1;
    log(`FAIL  ${drillCase.name}: the violation was accepted`);
    continue;
  }
  if (!result.output.includes(drillCase.expects)) {
    failures += 1;
    log(`FAIL  ${drillCase.name}: lint failed, but not for the reason given`);
    log(result.output.trim());
    continue;
  }
  log(`ok    ${drillCase.name}`);
}

if (failures > 0) {
  log(`${failures} of ${CASES.length} cases no longer fail as documented`);
  process.exit(1);
}

log(`all ${CASES.length} boundary rules still refuse what they document`);
