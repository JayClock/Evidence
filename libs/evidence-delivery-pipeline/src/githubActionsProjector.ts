import { fileURLToPath, URL as NodeURL } from 'node:url';
import {
  DEFAULT_WORKSPACE_CONFIG,
  type WorkspaceDeliveryConfig,
  managedWorkflow,
  readRegularFile,
} from '@evidence/model-io';
import { WORKSPACE_ACCEPTANCE_LIMITS } from '@evidence/schema';
import { requireVerificationProducts } from '@evidence/acceptance-compiler';

const contractGate = 'evidence-contract-gate.yml';
const acceptance = 'evidence-acceptance.yml';
const contractFuzz = 'evidence-contract-fuzz.yml';

type WorkflowName =
  | typeof contractGate
  | typeof acceptance
  | typeof contractFuzz;

function renderTemplate(
  name: WorkflowName,
  parameters: Readonly<Record<string, string>> = {},
): string {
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
    'client',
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
