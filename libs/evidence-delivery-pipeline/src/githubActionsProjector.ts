import { fileURLToPath, URL as NodeURL } from 'node:url';
import {
  DEFAULT_WORKSPACE_CONFIG,
  type WorkspaceDeliveryConfig,
  managedWorkflow,
  readRegularFile,
} from '@evidence/model-io';
import { WORKSPACE_ACCEPTANCE_LIMITS } from '@evidence/delivery-contracts';
import { requireVerificationProducts } from '@evidence/acceptance-compiler/products';

const contractGate = 'evidence-contract-gate.yml';
const acceptance = 'evidence-acceptance.yml';
const contractFuzz = 'evidence-contract-fuzz.yml';

type WorkflowName =
  | typeof contractGate
  | typeof acceptance
  | typeof contractFuzz;

const installCli = String.raw`prefix="$RUNNER_TEMP/evidence-cli"
unset EVIDENCE_OASDIFF_BIN NODE_PATH
CLI_VERSION=$(node -e '
  const value = require("node:fs").readFileSync(".evidence-cli-version", "utf8").replace(/\r?\n$/, "");
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(value);
  if (!match || match[4]?.split(".").some(part => /^0\d+$/.test(part)))
    throw Error("Expected an exact CLI SemVer in .evidence-cli-version");
  process.stdout.write(value);
')
npm install --global --prefix "$prefix" --registry https://registry.npmjs.org --include=optional "@evidence-modeling/cli@$CLI_VERSION"
actual=$("$prefix/bin/evidence" --version)
echo "$actual"
test "$actual" = "evidence/$CLI_VERSION" || { echo "Expected evidence/$CLI_VERSION" >&2; exit 1; }
node - "$prefix/bin/evidence" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const cli = fs.realpathSync(process.argv[2]);
const prefix = fs.realpathSync(path.resolve(path.dirname(process.argv[2]), '..')) + path.sep;
const pin = require(path.resolve(path.dirname(cli), '../package.json')).dependencies['@oasdiff/oasdiff'];
const launcher = require('node:module').createRequire(cli).resolve('@oasdiff/oasdiff/bin/oasdiff.js');
if (!launcher.startsWith(prefix)) throw Error('Expected local @oasdiff/oasdiff');
const version = require('node:child_process').execFileSync(process.execPath, [launcher, '--version'], { encoding: 'utf8' });
if (version.trim() !== 'oasdiff version ' + pin) throw Error('Expected oasdiff ' + pin);
NODE
echo "$prefix/bin" >> "$GITHUB_PATH"`.replaceAll('\n', '\n          ');

function renderTemplate(
  name: WorkflowName,
  options: Readonly<Record<string, string>> = {},
): string {
  const parameters: Record<string, string> = {
    INSTALL_CLI: installCli,
    ...options,
  };
  const template = readRegularFile(
    fileURLToPath(new NodeURL(`../github-actions/${name}`, import.meta.url)),
  )?.toString('utf8');
  if (!template)
    throw Error(`GITHUB_WORKFLOW_TEMPLATE: missing or empty ${name}`);
  const unused = new Set(Object.keys(parameters));
  // A numeric default before a parameter comment keeps the source YAML valid.
  const content = template.replace(
    /(?:\d+ # )?@@([^@\n]+)@@/g,
    (_, key: string) => {
      if (!Object.hasOwn(parameters, key)) {
        throw new Error(
          `GITHUB_WORKFLOW_TEMPLATE: ${name} has unknown parameter ${key}`,
        );
      }
      unused.delete(key);
      return parameters[key]!;
    },
  );
  if (!content.trim() || unused.size || content.includes('@@')) {
    throw new Error(
      `GITHUB_WORKFLOW_TEMPLATE: ${name} has invalid parameters or empty content`,
    );
  }
  return managedWorkflow(content);
}

export interface WorkflowRenderOptions {
  agentsMd?: boolean;
  workspaceDelivery?: Pick<Partial<WorkspaceDeliveryConfig>, 'agentsMd'>;
  concurrency?: number;
}

export function githubActionsProjector({
  agentsMd,
  workspaceDelivery,
  concurrency = DEFAULT_WORKSPACE_CONFIG.acceptance.concurrency,
}: WorkflowRenderOptions = {}): Record<string, string> {
  for (const stage of [
    'contract',
    'acceptance',
    'dod',
    'regression',
    'contract-fuzz',
  ] as const)
    requireVerificationProducts(stage);
  const configuredAgentsMd =
    workspaceDelivery?.agentsMd ?? DEFAULT_WORKSPACE_CONFIG.delivery.agentsMd;
  if (
    (agentsMd !== undefined && typeof agentsMd !== 'boolean') ||
    typeof configuredAgentsMd !== 'boolean'
  ) {
    throw new Error('GITHUB_WORKFLOW_PARAMETER: agentsMd must be a boolean');
  }
  const { min, max } = WORKSPACE_ACCEPTANCE_LIMITS.concurrency;
  if (
    !Number.isInteger(concurrency) ||
    concurrency < min ||
    concurrency > max
  ) {
    throw new Error(
      `GITHUB_WORKFLOW_PARAMETER: concurrency must be an integer from ${min} to ${max}`,
    );
  }

  const agentsMdFlag =
    agentsMd === undefined || agentsMd === configuredAgentsMd
      ? ''
      : agentsMd
        ? ' --agents-md'
        : ' --no-agents-md';
  return {
    [contractGate]: renderTemplate(contractGate, {
      AGENTS_MD_FLAG: agentsMdFlag,
    }),
    [acceptance]: renderTemplate(acceptance, {
      ACCEPTANCE_CONCURRENCY: String(concurrency),
    }),
    [contractFuzz]: renderTemplate(contractFuzz),
  };
}
