import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cac, type CAC, type Command } from 'cac';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from './context.js';

// Both tsc and the release bundle emit this module one level below the manifest.
const { version, hostBundle } = createRequire(import.meta.url)(
  '../package.json',
) as {
  version: string;
  hostBundle?: boolean;
};

const defaultContext = (): CommandContext => ({
  cwd: process.cwd(),
  stdout: (text) => process.stdout.write(`${text}\n`),
  stderr: (text) => process.stderr.write(`${text}\n`),
  color: Boolean(process.stdout.isTTY) && !('NO_COLOR' in process.env),
});

function createCli(context: CommandContext): CAC {
  const cli = cac('evidence');
  cli.option(
    '--workspace <dir>',
    'Target workspace root (default: discover from current directory)',
  );
  cli
    .command(
      'app-server',
      'Serve local JSON-RPC with --stdio (initialize first)',
    )
    .option('--stdio', 'Use Content-Length framed JSON-RPC')
    .action(async (options: CommandOptions) => {
      if (options.stdio !== true)
        throw new Error('app-server requires --stdio');

      const buildId = hostBundle
        ? createRequire(import.meta.url)('./host.json').buildId
        : version;
      return (await import('./appServer.js')).serve(
        buildId,
        process.stdin,
        process.stdout,
        hostBundle
          ? fileURLToPath(new URL('./starter-models/', import.meta.url))
          : undefined,
      );
    });
  cli
    .command('agent [action]', 'Start a conversation or run exec --prompt')
    .option('--prompt <text>', 'Run a single prompt')
    .action(async (action: string | undefined, options: CommandOptions) =>
      (await import('./commands/agent.js')).agentCommand(
        action,
        options,
        context,
      ),
    );
  cli
    .command('mcp', 'Serve MCP tools on a workspace or an authorized bridge')
    .option('--stdio', 'Use standard I/O')
    .option(
      '--bridge',
      'Use EVIDENCE_MCP_HTTP_URL and EVIDENCE_MCP_BEARER_TOKEN instead of --workspace',
    )
    .action(async (options: CommandOptions) =>
      (await import('./commands/agent.js')).serveTools('mcp', options, context),
    );
  cli
    .command('acp', 'Start the built-in ACP provider')
    .option('--stdio', 'Use standard I/O')
    .action(async (options: CommandOptions) =>
      (await import('./commands/agent.js')).serveTools('acp', options, context),
    );
  for (const name of ['model', 'assumption'] as const) {
    cli
      .command(
        name + ' <action>',
        name === 'model'
          ? 'Apply a model operator or a batch (apply)'
          : 'Resolve business assumptions (resolve)',
      )
      .option(
        '--input <file>',
        name === 'model'
          ? 'JSON operator or array of up to 1000 operations'
          : 'JSON object with a resolutions array',
      )
      .option(
        '--if-digest <digest>',
        'Require the SHA-256 from evidence inspect --digest',
      )
      .option('--json', 'Emit structured receipts and errors')
      .action(async (action: string, options: CommandOptions) =>
        (await import('./commands/edit.js')).editCommand(
          name,
          action,
          options,
          context,
        ),
      );
  }
  cli
    .command('journey <action>', 'Run an authored journey (run)')
    .option('--flow <id>', 'Journey ID')
    .option('--json', 'Emit structured results and errors')
    .action(async (action: string, options: CommandOptions) => {
      if (action !== 'run') throw Error('Expected journey run');
      return (await import('./commands/edit.js')).simulateCommand(
        'journey',
        options,
        context,
      );
    });
  cli
    .command('init', 'Initialize .evidence in an existing directory')
    .option('--name <name>', 'Model name')
    .option('--no-github', 'Skip generated GitHub workflows')
    .action(async (options: CommandOptions) =>
      (await import('./commands/init.js')).initCommand(options, context),
    );
  cli
    .command(
      'context <capability>',
      'Read a capability by slice key or operation ID',
    )
    .option(
      '--audience <view>',
      'Context view (full, frontend, backend, testing)',
    )
    .option(
      '--flow <id>',
      'Interpret the capability argument as an occurrence ID in this flow',
    )
    .option(
      '--obligation',
      'Interpret the capability argument as an obligation ID',
    )
    .action(async (capability: string, options: CommandOptions) =>
      (await import('./commands/context.js')).implementationContextCommand(
        capability,
        options,
        context,
      ),
    );
  cli
    .command(
      'handoff <sliceKey>',
      'Export one capability and its Bruno replay files',
    )
    .option('--out <dir>', 'New handoff directory')
    .action(async (sliceKey: string, options: CommandOptions) =>
      (await import('./commands/handoff.js')).handoffCommand(
        sliceKey,
        options,
        context,
      ),
    );
  cli
    .command('impact', 'Compare implementation slices from two saved models')
    .option('--baseline-workspace <dir>', 'Workspace with the earlier model')
    .action(async (options: CommandOptions) =>
      (await import('./commands/context.js')).impactCommand(options, context),
    );
  cli
    .command('check', 'Static model consistency and scope checks')
    .option('--scope <id>', 'Context responsibility scope (repeatable)', {
      type: [],
    })
    .option('--json', 'Machine-readable report')
    .option('--strict', 'Fail if any business assumptions are pending')
    .action(async (options: CommandOptions) =>
      (await import('./commands/check.js')).checkCommand(options, context),
    );
  cli
    .command(
      'story [action]',
      'Project flows, sync-reads or simulate a what-if scenario',
    )
    .option('--flow <id>', 'Filter by exact story or journey ID')
    .option('--step <ref>', 'Step reference for simulate')
    .option('--trigger <id>', 'What-if trigger ID (omit to list choices)')
    .option('--json', 'Emit structured simulation results and errors')
    .option('--format <type>', 'Output format: markdown | json | text', {
      default: 'markdown',
    })
    .option('--export', 'Write to .evidence/stories')
    .option('--compact', 'Compact stories (single-line JSON)')
    .action(async (action: string | undefined, options: CommandOptions) =>
      (await import('./commands/story.js')).storyCommand(
        options,
        context,
        action,
      ),
    );
  const acceptanceOptions = (command: Command) =>
    command
      .ignoreOptionDefaultValue()
      .option(
        '--target <url>',
        command.name === 'verify'
          ? 'Authorized service deployment URL'
          : 'Backend service base URL (required unless acceptance.targetHost is configured)',
      )
      .option(
        '--auth-profiles <json-or-file>',
        'Role credentials by subject slot; prefer a file or EVIDENCE_ACCEPTANCE_AUTH_PROFILES',
      )
      .option('--as-of <utc>', 'Business timestamp')
      .option('--timeout <ms>', 'Request timeout', { default: '5000' })
      .option('--json', 'Machine-readable report')
      .option('--gate <gate>', 'regression | dod')
      .option(
        '--baseline-workspace <dir>',
        'Baseline Evidence workspace for the gate',
      )
      .option('--filter <pattern>', 'Filter acceptance flows')
      .option('--tag <label>', 'Filter tags (repeatable)', { type: [] })
      .option('--tier <tier>', 'Filter acceptance tiers (repeatable)', {
        type: [],
      })
      .option('--rule <rule>', 'Filter derivation rules (repeatable)', {
        type: [],
      })
      .option(
        '--bail, --no-bail',
        'Override whether a failed stage stops later stages',
      )
      .option('--scope <id>', 'Test one business context against the target')
      .option(
        '--stub-map <json-or-file>',
        'Business context IDs mapped to HTTP stub URLs',
      )
      .option('--concurrency <n>', 'Maximum parallel flows', { default: '4' })
      .option(
        '--allow-drift, --no-allow-drift',
        'Report response drift as a warning. Input checks still apply',
      )
      .option(
        '--allow-pending, --no-allow-pending',
        'Allow pending DoD results (never turn failures green)',
      )
      .option('--write-reports', 'Write reports to .evidence/reports');
  acceptanceOptions(
    cli.command(
      'test',
      'Validate saved inputs before HTTP acceptance. Review stale files and run evidence export',
    ),
  )
    .option('--verbose', 'Detailed failures')
    .option('--report <format>', 'markdown | junit')
    .action(async (options: CommandOptions) =>
      (await import('./commands/test.js')).testCommand(options, context),
    );
  acceptanceOptions(
    cli.command(
      'verify <stage>',
      'Run contract, acceptance or contract-fuzz and write applicable reports',
    ),
  )
    .option('--mode <mode>', 'Contract fuzz input mode: negative | all')
    .option('--max-examples <n>', 'Contract fuzz examples per operation')
    .option('--seed <n>', 'Contract fuzz reproduction seed')
    .option('--report <format>', 'markdown | junit | sarif')
    .option(
      '--agents-md, --no-agents-md',
      'Match the exported agent entry setting',
    )
    .option(
      '--require-baseline',
      'Block contract verification without a published baseline',
    )
    .action(async (stage: string, options: CommandOptions) =>
      (await import('./commands/verify.js')).verifyCommand(
        stage,
        options,
        context,
      ),
    );
  cli
    .command('render', 'Rebuild Markdown offline from published JSON')
    .option(
      '--report <stage>',
      'Render one saved report instead of the publication',
    )
    // Keep static model checks independent of the delivery runtime.
    .action(async (options: CommandOptions) =>
      (await import('./commands/render.js')).renderCommand(options, context),
    );
  cli
    .command(
      'mock',
      'Replay one published HTTP development scenario on 127.0.0.1. Send X-Evidence-Session and X-Evidence-Role. POST /__evidence/reset resets a session.',
    )
    .option('--flow <id>', 'Published scenario flow ID (required)')
    .option('--port <number>', 'Loopback port, or 0 for an available port', {
      default: 4010,
    })
    // Keep mock runtime dependencies out of all unrelated commands.
    .action(async (options: CommandOptions) =>
      (await import('./commands/mock.js')).mockCommand(options, context),
    );
  cli
    .command(
      'export',
      'Export OpenAPI 3.1, HTTP acceptance suites and selected development types and mocks',
    )
    .ignoreOptionDefaultValue()
    .option('--openapi', 'Export the contract and selected types only')
    .option(
      '--confirm-removal <digest>',
      'Approve the exact removal reviewed with diff',
    )
    .option(
      '--deprecate-removed <sunset>',
      'Retain deprecated operations until the specified ISO sunset date',
    )
    .option('--tests', 'Export acceptance and implementation files only')
    .option(
      '--agents-md, --no-agents-md',
      'Synchronize the root AGENTS.md evidence entry (default: enabled)',
    )
    .option(
      '--github, --no-github',
      'Enable or skip generated GitHub workflows',
    )
    .option('--github-only', 'Export or verify only generated GitHub workflows')
    .option('--verify', 'Read-only exact byte verification')
    .option(
      '--strict',
      'With --verify, fail if any business assumptions are pending',
    )
    .option(
      '--watch',
      'Sync selected deliverables on save without starting a mock server',
    )
    .action(async (options: CommandOptions) =>
      (await import('./commands/export.js')).exportCommand(options, context),
    );
  cli
    .command('diff [base] [target]', 'Compare contracts')
    .option(
      '--review-removals',
      'List operations removed from the workspace release and print the confirmation digest',
    )
    .option('--format <format>', 'json | markdown (default: markdown)')
    .action(async (base: string, target: string, options: CommandOptions) =>
      (await import('./commands/diff.js')).diffCommand(
        base,
        target,
        options,
        context,
      ),
    );
  for (const [command, description] of [
    ['compile', 'Compile a checked model snapshot'],
    ['inspect', 'Inspect model files and counts'],
    ['lineage', 'Generate attribute lineage'],
  ] as const) {
    const registered = cli
      .command(command, description)
      .action(async (options: CommandOptions) =>
        (await import('./commands/model.js')).modelCommand(
          command,
          options,
          context,
        ),
      );
    if (command === 'inspect')
      registered
        .option('--digest', 'Print the saved source digest')
        .option('--json', 'Machine-readable summary');
    else registered.option('--compact', 'Compact JSON');
  }
  cli.help();
  cli.version(version);
  // cac's default printer writes to console. Render its registered metadata to
  // the injected output instead, keeping dispatch embeddable and JSON clean.
  cli.outputHelp = () => {
    const command = cli.matchedCommand;
    const commands = command ? [command] : cli.commands;
    const options = [...(command?.options ?? []), ...cli.globalCommand.options];
    context.stdout(
      [
        'Evidence — model-driven contracts and black-box acceptance',
        `Usage: evidence ${command?.rawName ?? '<command> [options]'}`,
        ...commands.map((entry) => `  ${entry.rawName}  ${entry.description}`),
        'Options:',
        ...options.map(
          (option) =>
            `  ${option.rawName}  ${option.description}${command?.config.ignoreOptionDefaultValue || option.config.default === undefined ? '' : ` (default: ${option.negated ? !option.config.default : option.config.default})`}`,
        ),
      ].join('\n'),
    );
  };
  cli.outputVersion = () => context.stdout(`evidence/${version}`);
  return cli;
}

function validateInvocation(cli: CAC): void {
  const command = cli.matchedCommand;
  if (!command)
    throw new Error(
      `Unknown command: ${cli.args[0] ?? ''}. Run evidence --help.`,
    );
  // mri may overwrite mixed aliases or repeated negations instead of
  // preserving an array.
  const raw = cli.rawArgs.slice(2);
  const end = raw.indexOf('--');
  const flags = end < 0 ? raw : raw.slice(0, end);
  for (const option of command.options.filter(
    (entry) => entry.names.length > 1 || entry.negated,
  )) {
    const count = flags.filter((token) =>
      option.names.some((name) => {
        const dashed = name.replace(
          /[A-Z]/g,
          (letter) => `-${letter.toLowerCase()}`,
        );
        const flag = `${name.length === 1 ? '-' : '--'}${dashed}`;
        const spellings = [flag, ...(option.negated ? [`--no-${dashed}`] : [])];
        return spellings.some(
          (spelling) => token === spelling || token.startsWith(`${spelling}=`),
        );
      }),
    ).length;
    if (count > 1) throw new Error(`Duplicate option: --${option.name}`);
  }
  // cac uses arrays for repeated options; only explicitly repeatable flags may
  // accept them.
  for (const [name, value] of Object.entries(cli.options)) {
    if (name === '--') {
      if ((value as unknown[]).length)
        throw new Error('Unexpected arguments after --');
      continue;
    }
    if (Array.isArray(value) && value.every((item) => item === undefined)) {
      delete cli.options[name];
      continue;
    }
    const option = command.options.find((entry) => entry.names.includes(name));
    if (Array.isArray(value) && !Array.isArray(option?.config.type))
      throw new Error(`Duplicate option: --${name}`);
    if (Array.isArray(value)) {
      if (value.some((item) => item === true || item === false))
        throw new Error(`Expected a nonempty option value: --${name}`);
      cli.options[name] = value.map(stringOption);
    }
  }
  if (cli.args.length > command.args.length)
    throw new Error(`Unexpected arguments. Usage: evidence ${command.rawName}`);
}

export async function dispatch(
  argv: readonly string[],
  context: CommandContext = defaultContext(),
): Promise<number> {
  try {
    const args = [...argv];
    if (args.length === 0 || args[0] === 'help') args.splice(0, 1, '--help');
    const cli = createCli(context);
    cli.parse(['node', 'evidence', ...args], { run: false });
    if (cli.options.help || cli.options.version) return 0;
    cli.args = [...cli.args, ...cli.options['--']];
    cli.options['--'] = [];
    validateInvocation(cli);
    return (await cli.runMatchedCommand()) as number;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (argv.includes('--json'))
      context.stdout(JSON.stringify({ passed: false, error: message }));
    else context.stderr(`Error: ${message}`);
    return 1;
  }
}
