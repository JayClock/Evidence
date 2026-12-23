import nx from '@nx/eslint-plugin';

// Check class fragments at their definition too, including variants passed to cn().
const arbitraryHexColor = String.raw`/(?:[\w-]+-\[|\[[\w-]+:)[^\s\]]*#[a-fA-F0-9]{3,8}\b[^\s\]]*\]/`;
export const desktopModelEditors = [
  'apps/desktop/src/renderer/**/*.{ts,tsx}',
  'libs/desktop/feature-*/src/**/*.{ts,tsx}',
];
export const tests = ['**/*.{spec,test}.{ts,tsx}'];
export const retiredJsonImports = [
  {
    name: 'canonicalize',
    message: 'Use compactCanonicalJson from @evidence/schema.',
  },
];
export const privateModelImports = [
  {
    regex: String.raw`(?:^@evidence/model-|(?:^|/)evidence-model-)(?:core|session)/(?:src|dist|mutations|operators|selection|session)(?:/|$)`,
    message: 'Use the public model package API.',
  },
  {
    group: ['@evidence/model-core', '@evidence/model-session'],
    importNamePattern: '^(?!executeOperator$).*(?:Mutator|Operator)$',
    allowTypeImports: true,
    message: 'Dispatch a registered model operator.',
  },
];
export const editorWriteImports = {
  group: ['@evidence/model-session'],
  importNames: [
    'MODEL_OPERATORS',
    'createModelSession',
    'applyModelPatches',
    'executeOperator',
    'prepareCommittedTransaction',
  ],
  message: 'Route editor mutations through the CLI workspace session.',
};
const desktopSyntax = [
  {
    selector:
      'JSXOpeningElement[name.type="JSXIdentifier"][name.name="select"]',
    message: 'Use Select from @evidence/desktop-ui-kit.',
  },
  {
    selector: `Literal[value=${arbitraryHexColor}], TemplateElement[value.raw=${arbitraryHexColor}]`,
    message: 'Use a desktop theme token for Tailwind colors.',
  },
  {
    selector:
      'CallExpression[callee.type="MemberExpression"]:matches([callee.property.name=/^(mutate|applyPatchBatch)$/], [callee.property.value=/^(mutate|applyPatchBatch)$/])',
    message: 'Use session.dispatch with a typed operator command.',
  },
];

export const nativeImport = {
  regex: '(?:^@evidence/desktop-native|(?:^|/)desktop/native)(?:/|$)',
  message: 'Native is available only to desktop main.',
};
const fsPattern = '^(?:node:)?fs(?:/|$)';
const fsMessage = 'Route filesystem I/O through @evidence/model-io.';
const acpProbeMessage =
  'Use named imports of node:fs constants and node:fs/promises access or stat for ACP executable detection.';
const enginePackages =
  'model-core|model-session|fulfillment|api|acceptance|acceptance-compiler|delivery-pipeline|sensors|model-io';
const rendererSensorsPattern = '^@evidence/sensors(?:/|$)';
const rendererSensorsMessage =
  'Run sensors through the CLI workspace session; read diagnostics from evidence-model-core.';
const rendererSensorsImport = {
  regex: rendererSensorsPattern,
  message: rendererSensorsMessage,
};
const mainEnginePattern = `^@evidence/(?:${enginePackages}|schema)(?:/|$)`;
const contractEnginePattern = `^@evidence/(?:${enginePackages}|agent)(?:/|$)`;
const schemaPattern = '^@evidence/schema(?:/|$)';
const mainEngineMessage =
  'Compose model transactions, validation and delivery through the CLI workspace session.';
const contractEngineMessage =
  'Desktop contracts may import engine types only. Move runtime logic to the owning layer.';

const runtimeImportSyntax = (pattern, message) => {
  const escaped = pattern.replaceAll('/', '\\/');
  return [
    { selector: `ImportExpression[source.value=/${escaped}/]`, message },
    {
      selector: `CallExpression[callee.name='require'][arguments.0.value=/${escaped}/]`,
      message,
    },
    {
      selector: `TSImportEqualsDeclaration[moduleReference.expression.value=/${escaped}/]`,
      message,
    },
  ];
};

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    basePath: import.meta.dirname,
    files: ['libs/evidence-protocol/src/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'Literal[value=/^(node:|fs$|child_process$|os$|path$|stream$)/]',
          message: 'CLI protocol is platform independent.',
        },
      ],
    },
  },
  {
    ignores: [
      '**/dist',
      '**/out-tsc',
      '**/.vitepress/cache',
      '**/.vitepress/dist',
      '**/evidence-delivery-pipeline/scalar/**',
      'scalar/**',
      '**/vite.config.*.timestamp*',
      '**/vitest.config.*.timestamp*',
    ],
  },
  {
    files: ['**/*.{ts,tsx,cts,mts,js,jsx,cjs,mjs}'],
    rules: {
      'no-restricted-imports': ['error', { paths: retiredJsonImports }],
    },
  },
  {
    basePath: import.meta.dirname,
    files: ['apps/desktop/src/main/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: retiredJsonImports,
          patterns: [
            {
              regex: mainEnginePattern,
              allowTypeImports: true,
              message: mainEngineMessage,
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...runtimeImportSyntax(mainEnginePattern, mainEngineMessage),
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: ['libs/desktop/contracts/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: retiredJsonImports,
          patterns: [
            {
              regex: contractEnginePattern,
              allowTypeImports: true,
              message: contractEngineMessage,
            },
            {
              regex: schemaPattern,
              allowTypeImports: true,
              allowImportNamePattern:
                '^(?:\\w+Schema|isDomainModelDocumentShape)$',
              message:
                'Use only schemas and validation guards from evidence-schema in IPC contracts.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...runtimeImportSyntax(contractEnginePattern, contractEngineMessage),
        ...runtimeImportSyntax(schemaPattern, contractEngineMessage),
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: [
      '**/*.{ts,tsx,js,jsx}',
      'apps/desktop/vite.{main,preload,renderer}.config.mjs',
      'apps/desktop/scripts/desktop-bundle*.mjs',
    ],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints: [
            // Apps compose libraries; a library never reaches into an app.
            // Without this the workspace-wide `*` rule accepted any edge, so a
            // package could import the Electron main process.
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: ['type:lib'],
            },
            {
              allSourceTags: ['type:app', 'scope:desktop'],
              notDependOnLibsWithTags: ['scope:workspace'],
            },
            {
              sourceTag: 'type:lib',
              onlyDependOnLibsWithTags: ['type:lib'],
            },

            // The architectural rings, outermost last. Each ring may only
            // depend on the rings below it, and on itself: `canvas-interaction`
            // composes `model-core`, and acceptance composes API projection.
            // Nothing below may reach upward, which is what
            // kept failing silently before: `tsc` resolves the path, so only
            // this rule notices a schema importing a projection.
            {
              // The vocabulary and the AST every other ring reads.
              sourceTag: 'layer:schema',
              onlyDependOnLibsWithTags: [],
            },
            {
              // Pure in-memory engines: the graph, CEL, simulation, geometry.
              sourceTag: 'layer:domain',
              onlyDependOnLibsWithTags: ['layer:schema', 'layer:domain'],
            },
            {
              // Disk and file adapters: Node only, but never a projection.
              sourceTag: 'layer:io',
              onlyDependOnLibsWithTags: ['layer:domain', 'layer:schema'],
            },
            {
              // Stateless presentational controls; a feature composes them,
              // they never compose a feature.
              sourceTag: 'layer:ui',
              onlyDependOnLibsWithTags: ['layer:ui', 'layer:schema'],
            },
            {
              // Delivery projections: API contracts and topology.
              sourceTag: 'layer:projection',
              onlyDependOnLibsWithTags: [
                'layer:projection',
                'layer:domain',
                'layer:io',
                'layer:schema',
              ],
            },
            {
              // The agent harness, its sensors and the MCP bridge.
              sourceTag: 'layer:orchestration',
              onlyDependOnLibsWithTags: [
                'layer:orchestration',
                'layer:projection',
                'layer:domain',
                'layer:io',
                'layer:schema',
              ],
            },
            {
              // Node-side desktop services implement contracts and compose the engines.
              sourceTag: 'layer:service',
              onlyDependOnLibsWithTags: [
                'surface:runtime',
                'layer:contract',
                'layer:orchestration',
                'layer:projection',
                'layer:io',
                'layer:domain',
                'layer:schema',
              ],
            },
            {
              // Desktop transport DTOs; no Electron or view implementation.
              sourceTag: 'layer:contract',
              onlyDependOnLibsWithTags: [
                'surface:protocol',
                'layer:schema',
                'layer:domain',
                'layer:projection',
                'layer:orchestration',
              ],
            },
            {
              // Feature libraries assemble the rings below them for one screen.
              sourceTag: 'layer:feature',
              onlyDependOnLibsWithTags: [
                'layer:contract',
                'layer:ui',
                'layer:orchestration',
                'layer:projection',
                'layer:domain',
                'layer:schema',
                'layer:testing',
              ],
            },
            {
              // Fixtures and render harnesses: read-only for the rings above,
              // and never a place to put production behaviour.
              sourceTag: 'layer:testing',
              onlyDependOnLibsWithTags: [
                'layer:domain',
                'layer:contract',
                'layer:ui',
                'layer:schema',
              ],
            },
            {
              // The shell assembles anything; nothing may import it.
              sourceTag: 'layer:app',
              onlyDependOnLibsWithTags: ['*'],
            },

            // Where the code runs. A universal library is the one contract
            // both runtimes share, so it may not lean on either side; a
            // browser library may reach a Node project only through the
            // surface it explicitly publishes for the browser.
            {
              sourceTag: 'surface:runtime',
              notDependOnLibsWithTags: ['scope:desktop', 'layer:testing'],
              bannedExternalImports: ['electron', 'react', 'react-dom'],
            },
            {
              sourceTag: 'scope:cli',
              notDependOnLibsWithTags: ['scope:desktop'],
              bannedExternalImports: ['electron'],
            },
            {
              sourceTag: 'surface:protocol',
              bannedExternalImports: [
                'electron',
                'react',
                'node:*',
                'fs',
                'path',
                'os',
                'child_process',
                'stream',
              ],
              notDependOnLibsWithTags: ['scope:desktop', 'platform:node'],
            },
            {
              sourceTag: 'platform:universal',
              onlyDependOnLibsWithTags: ['platform:universal'],
            },
            {
              sourceTag: 'platform:node',
              onlyDependOnLibsWithTags: [
                'platform:node',
                'platform:universal',
                // The Electron shell renders a browser UI; the ring rules
                // above still decide which browser library it may assemble.
                'platform:browser',
              ],
            },
            {
              sourceTag: 'platform:browser',
              onlyDependOnLibsWithTags: [
                'platform:browser',
                'platform:universal',
                // A Node project that publishes a browser-safe entry.
                'surface:browser-safe',
              ],
              bannedExternalImports: [
                'electron',
                '@modelcontextprotocol/sdk',
                '@earendil-works/pi-coding-agent',
              ],
            },

            // The business contexts. The ring rules already drop most wrong
            // edges; these catch the ones two libraries share a layer on:
            // acceptance composes the API contract, never the other way around,
            // and a desktop-only fixture library is not
            // something a model package may reach for.
            ...[
              'shared',
              'model',
              'api',
              'acceptance',
              'delivery',
              'sensors',
              'agent',
              'mcp',
              'desktop',
              'cli',
              'docs',
            ].map((scope) => ({
              sourceTag: 'scope:' + scope,
              notDependOnLibsWithTags: ['scope:evals'],
            })),
            {
              sourceTag: 'scope:evals',
              onlyDependOnLibsWithTags: [
                'scope:shared',
                'scope:model',
                'scope:api',
                'scope:sensors',
                'scope:agent',
                'scope:mcp',
              ],
            },
            {
              sourceTag: 'scope:shared',
              notDependOnLibsWithTags: ['scope:desktop', 'layer:testing'],
            },
            {
              sourceTag: 'scope:model',
              notDependOnLibsWithTags: ['scope:desktop', 'layer:testing'],
            },
            {
              sourceTag: 'scope:api',
              notDependOnLibsWithTags: ['scope:desktop', 'layer:testing'],
            },
            {
              sourceTag: 'scope:acceptance',
              notDependOnLibsWithTags: [
                'scope:delivery',
                'scope:desktop',
                'scope:agent',
                'scope:mcp',
                'layer:testing',
              ],
            },
            {
              sourceTag: 'scope:delivery',
              notDependOnLibsWithTags: [
                'scope:desktop',
                'scope:agent',
                'scope:mcp',
                'layer:testing',
              ],
            },
            {
              sourceTag: 'scope:sensors',
              notDependOnLibsWithTags: [
                'scope:desktop',
                'scope:agent',
                'scope:mcp',
                'layer:testing',
              ],
            },
            {
              sourceTag: 'scope:agent',
              notDependOnLibsWithTags: [
                'scope:desktop',
                'scope:mcp',
                'scope:sensors',
                'layer:testing',
              ],
            },
            {
              sourceTag: 'scope:mcp',
              notDependOnLibsWithTags: ['scope:desktop', 'layer:testing'],
            },
          ],
        },
      ],
    },
  },
  {
    // Nx runs ESLint from each project, which also imports this config.
    basePath: import.meta.dirname,
    files: desktopModelEditors,
    rules: {
      'no-restricted-syntax': [
        'error',
        ...desktopSyntax,
        ...runtimeImportSyntax(rendererSensorsPattern, rendererSensorsMessage),
        ...runtimeImportSyntax(nativeImport.regex, nativeImport.message),
      ],
    },
  },
  ...[
    ['model-core', 'fulfillment|model-session'],
    ['fulfillment', 'model-session'],
    ['model-session', null],
  ].map(([source, forbidden]) => {
    const message =
      'Model dependencies flow from session to fulfillment to core.';
    const reverseDependency = forbidden && {
      regex: `^@evidence/(?:${forbidden})(?:/|$)`,
      message,
    };
    const patterns = [
      ...privateModelImports,
      { regex: fsPattern, message: fsMessage },
      ...(reverseDependency ? [reverseDependency] : []),
    ];
    return {
      basePath: import.meta.dirname,
      files: [`libs/evidence-${source}/src/**/*.{ts,mts,cts,js,mjs,cjs}`],
      rules: {
        'no-restricted-imports': [
          'error',
          { paths: retiredJsonImports, patterns },
        ],
        'no-restricted-syntax': [
          'error',
          ...runtimeImportSyntax(fsPattern, fsMessage),
          ...(reverseDependency
            ? runtimeImportSyntax(reverseDependency.regex, message)
            : []),
        ],
      },
    };
  }),
  {
    basePath: import.meta.dirname,
    files: ['libs/evidence-{agent,mcp}/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: retiredJsonImports, patterns: privateModelImports },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: [
      'libs/evidence-{api,acceptance,acceptance-compiler,delivery-pipeline,sensors,agent,mcp}/src/**/*.{ts,mts,cts,js,mjs,cjs}',
      'libs/desktop/native/src/**/*.{ts,mts,cts,js,mjs,cjs}',
      'apps/cli/src/**/*.ts',
    ],
    ignores: [
      ...tests,
      'libs/evidence-acceptance/src/runner/playwright/**/*.ts',
      'libs/evidence-acceptance/src/diff/oasdiffRunner.ts',
      // Process-side credential checks and local MCP registration, not workspace I/O.
      'libs/evidence-agent/src/harness/piAcpHarnessAgent.ts',
      'libs/evidence-agent/src/harness/fixtures/**',
      'libs/desktop/native/src/mcp/clientRegistration.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: retiredJsonImports,
          patterns: [
            ...privateModelImports,
            { regex: fsPattern, message: fsMessage },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...runtimeImportSyntax(fsPattern, fsMessage),
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: ['libs/desktop/native/src/ai/acp/launchResolver.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            ...retiredJsonImports,
            {
              name: 'node:fs',
              allowImportNames: ['constants'],
              message: acpProbeMessage,
            },
            {
              name: 'node:fs/promises',
              allowImportNames: ['access', 'stat'],
              message: acpProbeMessage,
            },
          ],
          patterns: [
            ...privateModelImports,
            {
              regex: `^(?!node:fs(?:/promises)?$)${fsPattern.slice(1)}`,
              message: fsMessage,
            },
            { regex: '^(?:node:)?module$', message: acpProbeMessage },
            {
              regex: '^@evidence/model-io(?:/|$)',
              message: 'Route model I/O through the CLI workspace session.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            ':matches(ImportDeclaration[specifiers.length=0], ExportNamedDeclaration, ExportAllDeclaration)[source.value=/^node:fs(?:\\/promises)?$/]',
          message: acpProbeMessage,
        },
        {
          selector:
            ':matches(ImportExpression, TSImportEqualsDeclaration, Identifier[name=/^(?:require|getBuiltinModule)$/], Literal[value=/^(?:require|getBuiltinModule)$/])',
          message: acpProbeMessage,
        },
        {
          selector: `TSImportType Literal[value=/${fsPattern.replaceAll('/', '\\/')}/]`,
          message: acpProbeMessage,
        },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    // Nx tags the entire Electron application as Node, so enforce the
    // renderer's Node-sensor restriction here, including renderer tests.
    files: desktopModelEditors,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: retiredJsonImports,
          patterns: [
            ...privateModelImports,
            nativeImport,
            rendererSensorsImport,
          ],
        },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: desktopModelEditors,
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: retiredJsonImports,
          patterns: [
            ...privateModelImports,
            editorWriteImports,
            nativeImport,
            rendererSensorsImport,
          ],
        },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: desktopModelEditors,
    ignores: tests,
    rules: {
      'no-restricted-syntax': [
        'error',
        ...desktopSyntax,
        ...runtimeImportSyntax(rendererSensorsPattern, rendererSensorsMessage),
        ...runtimeImportSyntax(nativeImport.regex, nativeImport.message),
        {
          selector:
            'CallExpression[callee.type="MemberExpression"]:matches([callee.property.name=/^(applyCommittedTransaction|applyCommittedTurn|reloadDocument|createModelSession|executeOperator|applyModelPatches)$/], [callee.property.value=/^(applyCommittedTransaction|applyCommittedTurn|reloadDocument|createModelSession|executeOperator|applyModelPatches)$/])',
          message: 'Only the CLI workspace session can commit model changes.',
        },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: ['apps/desktop/src/preload/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: retiredJsonImports, patterns: [nativeImport] },
      ],
      'no-restricted-syntax': [
        'error',
        ...runtimeImportSyntax(nativeImport.regex, nativeImport.message),
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: ['libs/desktop/native/src/projects/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: retiredJsonImports,
          patterns: [
            ...privateModelImports,
            { regex: fsPattern, message: fsMessage },
            {
              regex: '(?:^|/)(?:ai|mcp)(?:/|$)',
              message: 'Projects cannot import private AI or MCP modules.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      '**/*.ts',
      '**/*.tsx',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.jsx',
      '**/*.cjs',
      '**/*.mjs',
    ],
    // Override or add rules here
    rules: {},
  },
];
