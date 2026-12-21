import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { workflowMarker } from '@evidence/model-io';
import {
  githubActionsProjector,
  type WorkflowRenderOptions,
} from './githubActionsProjector.js';

const contractFile = 'evidence-contract-gate.yml';
const acceptanceFile = 'evidence-acceptance.yml';
const fuzzFile = 'evidence-contract-fuzz.yml';
const files = githubActionsProjector();
const contract = parse(files[contractFile]!);
const acceptance = parse(files[acceptanceFile]!);
const fuzz = parse(files[fuzzFile]!);
const contractSteps = contract.jobs.contract.steps;
const acceptanceSteps = acceptance.jobs.acceptance.steps;
const clientSteps = acceptance.jobs.client.steps;
const fuzzSteps = fuzz.jobs['contract-fuzz'].steps;
const scopeStep = acceptanceSteps.find(
  (step: { id?: string }) => step.id === 'scope',
);
const decisionStep = acceptanceSteps.find(
  (step: { id?: string }) => step.id === 'decision',
);
const clientStep = clientSteps.find(
  (step: { id?: string }) => step.id === 'verify-client',
);

type RunStep = { run: string };

function cliArgs(step: RunStep, env: Record<string, string>) {
  // Exercise the Bash-to-CLI boundary with a command that records its argv.
  const script = `evidence() { printf '%s\\0' "$@"; }\n${step.run}`;
  return execFileSync(
    'bash',
    ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script],
    { encoding: 'utf8', env: { ...process.env, ...env } },
  )
    .split('\0')
    .slice(0, -1);
}

function withStepDirectory(run: (root: string) => void) {
  const root = mkdtempSync(path.join(tmpdir(), 'evidence-workflow-step-'));
  try {
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function runStep(
  step: RunStep,
  cwd: string,
  env: Record<string, string>,
  prelude = '',
) {
  const result = spawnSync(
    'bash',
    [
      '--noprofile',
      '--norc',
      '-eo',
      'pipefail',
      '-c',
      `${prelude}\n${step.run}`,
    ],
    { cwd, encoding: 'utf8', env: { ...process.env, ...env } },
  );
  if (result.error) throw result.error;
  return result;
}

const clientInputs = {
  CLIENT_TARGET_URL: '',
  CLIENT_BINDING: '',
  CLIENT_FLOW: '',
  CLIENT_OCCURRENCE: '',
};

const checkClientCommand = `evidence() {
  [[ -z "\${EVIDENCE_CLIENT_AUTH_PROFILES+x}\${EVIDENCE_ACCEPTANCE_AUTH_PROFILES+x}" ]] || return 90
  for arg; do
    case "$arg" in
      --auth-profiles=*)
        file="\${arg#--auth-profiles=}"
        [[ "$(<"$file")" == "$EXPECTED_PROFILES" ]] || return 91
        "$TEST_NODE" -e 'if ((require("node:fs").statSync(process.argv[1]).mode & 0o777) !== 0o600) process.exit(92)' "$file" || return $?
        ;;
    esac
  done
  printf '%s\\0' "$@" "$EVIDENCE_CHROMIUM_EXECUTABLE"
  return "$CLI_STATUS"
}`;

describe('native GitHub workflows', () => {
  it('keeps stable managed workflow names', () => {
    expect(Object.keys(files)).toEqual([
      contractFile,
      acceptanceFile,
      fuzzFile,
    ]);
    for (const file of Object.values(files)) {
      expect(file.split('\n')[0]).toBe(workflowMarker);
      expect(parse(file).permissions).toEqual({ contents: 'read' });
    }
  });

  it.each([
    [contractFile, contractSteps],
    [acceptanceFile, acceptanceSteps],
    ['client job', clientSteps],
    [fuzzFile, fuzzSteps],
  ])('pins the npm CLI and honors an explicit source ref in %s', (_, steps) => {
    const source =
      "vars.EVIDENCE_CLI_VERSION == '' || vars.EVIDENCE_FRAMEWORK_REF != ''";
    const published =
      "vars.EVIDENCE_CLI_VERSION != '' && vars.EVIDENCE_FRAMEWORK_REF == ''";
    expect(
      steps.filter(
        (step: { uses?: string }) => step.uses === 'actions/checkout@v4',
      ),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Check out Evidence',
          if: source,
          with: {
            repository:
              "${{ vars.EVIDENCE_FRAMEWORK_REPOSITORY || 'JayClock/Evidence' }}",
            ref: "${{ vars.EVIDENCE_FRAMEWORK_REF || 'main' }}",
            path: '.evidence-toolchain',
            'persist-credentials': false,
          },
        }),
      ]),
    );
    for (const step of steps) {
      if (step.uses === 'actions/checkout@v4')
        expect(step.with['persist-credentials']).toBe(false);
      if (step.run) expect(step.run).not.toContain('${{');
    }
    expect(steps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Build Evidence CLI',
          if: source,
          run: expect.stringContaining('pnpm nx build cli'),
        }),
        expect.objectContaining({
          uses: 'actions/setup-node@v4',
          if: source,
          with: expect.objectContaining({ cache: 'pnpm' }),
        }),
        expect.objectContaining({
          uses: 'actions/cache@v4',
          if: published,
          with: {
            path: '~/.npm',
            key: 'evidence-cli-${{ runner.os }}-${{ runner.arch }}-${{ vars.EVIDENCE_CLI_VERSION }}',
          },
        }),
        expect.objectContaining({
          name: 'Install the pinned Evidence CLI',
          if: published,
          env: { CLI_VERSION: '${{ vars.EVIDENCE_CLI_VERSION }}' },
          run: expect.stringContaining('"@jayclock/evidence-cli@$CLI_VERSION"'),
        }),
      ]),
    );
  });

  it('checks the PR candidate against a separate checkout of its base SHA', () => {
    expect(contract.on).toEqual(['pull_request', 'push']);
    expect(contractSteps[0]).toMatchObject({ uses: 'actions/checkout@v4' });
    expect(contractSteps).toContainEqual(
      expect.objectContaining({
        if: "github.event_name == 'pull_request'",
        with: {
          ref: '${{ github.event.pull_request.base.sha }}',
          path: '.evidence-baseline',
          'persist-credentials': false,
        },
      }),
    );
    const build = contractSteps.find(
      (step: { name?: string }) => step.name === 'Build Evidence CLI',
    );
    expect(build.run).toContain('pnpm api:setup');
    expect(build.run).toContain('EVIDENCE_OASDIFF_BIN=');
    expect(contractSteps.at(-2).env.BASELINE_WORKSPACE).toBe(
      "${{ github.event_name == 'pull_request' && '.evidence-baseline' || '' }}",
    );
  });

  it.skipIf(process.platform === 'win32').each<{
    options: WorkflowRenderOptions;
    baseline: string;
    flags: string[];
  }>([
    { options: {}, baseline: '', flags: [] },
    {
      options: { agentsMd: false },
      baseline: '.evidence-baseline',
      flags: ['--baseline-workspace', '.evidence-baseline', '--no-agents-md'],
    },
    {
      options: { agentsMd: true, workspaceDelivery: { agentsMd: false } },
      baseline: '',
      flags: ['--agents-md'],
    },
    {
      options: { agentsMd: false, workspaceDelivery: { agentsMd: false } },
      baseline: '',
      flags: [],
    },
  ])(
    'passes baseline and any agent override to verify contract ($options)',
    ({ options, baseline, flags }) => {
      const step = parse(
        githubActionsProjector(options)[contractFile]!,
      ).jobs.contract.steps.at(-2);
      expect(cliArgs(step, { BASELINE_WORKSPACE: baseline })).toEqual([
        'verify',
        'contract',
        ...flags,
      ]);
    },
  );

  it('routes PR acceptance through CLI and consumes the CLI decision for other events', () => {
    expect(acceptance.on).toHaveProperty('pull_request');
    const manual = acceptance.on.workflow_dispatch.inputs;
    expect(manual).toEqual(acceptance.on.workflow_call.inputs);
    expect(manual).toMatchObject({
      target_url: { type: 'string', required: true },
      gate: { type: 'string' },
      tier: { type: 'string' },
      scope: { type: 'string' },
      baseline_ref: { type: 'string' },
      concurrency: { type: 'number', default: 4 },
      bail: { type: 'string' },
      stub_map: { type: 'string' },
    });
    const job = acceptance.jobs.acceptance;
    expect(job.if).toBeUndefined();
    expect(job.env.BASELINE_REF).toBe(
      '${{ inputs.baseline_ref || github.event.pull_request.base.sha }}',
    );
    expect(acceptanceSteps).toContainEqual(
      expect.objectContaining({
        if: "env.BASELINE_REF != ''",
        with: {
          ref: '${{ env.BASELINE_REF }}',
          path: '.evidence-baseline',
          'persist-credentials': false,
        },
      }),
    );
    expect(acceptanceSteps.at(-3)).toMatchObject({
      id: 'verify',
      env: {
        TARGET_URL:
          '${{ inputs.target_url || vars.EVIDENCE_ACCEPTANCE_TARGET_URL }}',
        GATE: "${{ inputs.gate || (github.event_name == 'pull_request' && 'dod') || '' }}",
        EVIDENCE_ACCEPTANCE_AUTH_PROFILES:
          '${{ secrets.EVIDENCE_ACCEPTANCE_AUTH_PROFILES }}',
      },
    });
    expect(job.outputs).toEqual({ fuzz: '${{ steps.decision.outputs.run }}' });
    expect(acceptance.jobs['contract-fuzz']).toEqual({
      needs: 'acceptance',
      if: "github.event_name != 'pull_request' && needs.acceptance.outputs.fuzz == 'true'",
      uses: './.github/workflows/evidence-contract-fuzz.yml',
      with: {
        target_url:
          '${{ inputs.target_url || vars.EVIDENCE_ACCEPTANCE_TARGET_URL }}',
      },
      secrets: {
        EVIDENCE_FUZZ_AUTH_HEADER: '${{ secrets.EVIDENCE_FUZZ_AUTH_HEADER }}',
      },
    });
  });

  it('requires explicit client authorization and separates its credentials and reports', () => {
    expect(acceptance.on.workflow_call.inputs).toMatchObject({
      verify_client: { type: 'boolean', default: false },
      client_target_url: { type: 'string' },
      client_binding: { type: 'string' },
      client_flow: { type: 'string' },
      client_occurrence: { type: 'string' },
      service_only_reason: { type: 'string' },
    });
    expect(
      acceptance.on.workflow_call.secrets.EVIDENCE_CLIENT_AUTH_PROFILES,
    ).toEqual({ required: false });
    expect(acceptance.jobs.client.if).toBe(
      "github.event_name != 'pull_request' && github.event_name != 'pull_request_target' && inputs.verify_client == true",
    );
    expect(clientStep.env).toEqual({
      EVIDENCE_CLIENT_AUTH_PROFILES:
        '${{ secrets.EVIDENCE_CLIENT_AUTH_PROFILES }}',
      CLIENT_TARGET_URL: '${{ inputs.client_target_url }}',
      CLIENT_BINDING: '${{ inputs.client_binding }}',
      CLIENT_FLOW: '${{ inputs.client_flow }}',
      CLIENT_OCCURRENCE: '${{ inputs.client_occurrence }}',
    });
    const credentialSteps = [...acceptanceSteps, ...clientSteps].filter(
      (step: { env?: Record<string, string> }) =>
        step.env && Object.hasOwn(step.env, 'EVIDENCE_CLIENT_AUTH_PROFILES'),
    );
    expect(credentialSteps).toEqual([clientStep]);
    expect(clientSteps.at(-1)).toMatchObject({
      if: "always() && steps.clear-reports.outcome == 'success'",
      uses: 'actions/upload-artifact@v4',
      with: {
        name: 'evidence-client',
        path: '.evidence/reports/client.*',
        'include-hidden-files': true,
        'if-no-files-found': 'error',
      },
    });
    expect(
      clientSteps.some(
        (step: Record<string, unknown>) => 'continue-on-error' in step,
      ),
    ).toBe(false);
  });

  it.skipIf(process.platform === 'win32').each([
    [
      'pull_request',
      '',
      '',
      'Only service verification applies. Pull request runs have no authorized client deployment.',
    ],
    [
      'push',
      'false',
      'This deployment exposes only the service API.',
      'Only service verification applies. This deployment exposes only the service API.',
    ],
    [
      'workflow_dispatch',
      'true',
      '',
      'Service and client verification apply to this deployment run.',
    ],
  ])(
    'records the applicability of client verification on %s',
    (event, verify, reason, summary) => {
      withStepDirectory((root) => {
        const file = path.join(root, 'summary');
        const result = runStep(scopeStep, root, {
          ...clientInputs,
          TRIGGER: event,
          VERIFY_CLIENT: verify,
          SERVICE_ONLY_REASON: reason,
          GITHUB_STEP_SUMMARY: file,
        });
        expect(result.status, result.stderr).toBe(0);
        expect(readFileSync(file, 'utf8').trim()).toBe(summary);
      });
    },
  );

  it
    .skipIf(process.platform === 'win32')
    .each<[Record<string, string>, string]>([
      [{ SERVICE_ONLY_REASON: ' \t' }, 'Provide service_only_reason'],
      [
        { CLIENT_TARGET_URL: 'https://client.example' },
        'Set verify_client to true',
      ],
      [{ CLIENT_BINDING: 'client-binding.json' }, 'Set verify_client to true'],
      [{ CLIENT_FLOW: 'direct-order' }, 'Set verify_client to true'],
      [{ CLIENT_OCCURRENCE: 'sign' }, 'Set verify_client to true'],
      [
        { TRIGGER: 'pull_request', VERIFY_CLIENT: 'true' },
        'outside the pull request',
      ],
      [
        { TRIGGER: 'pull_request_target', VERIFY_CLIENT: 'true' },
        'outside the pull request',
      ],
    ])('blocks an invalid client scope %j', (overrides, diagnostic) => {
    withStepDirectory((root) => {
      const file = path.join(root, 'summary');
      const result = runStep(scopeStep, root, {
        ...clientInputs,
        TRIGGER: 'workflow_dispatch',
        VERIFY_CLIENT: 'false',
        SERVICE_ONLY_REASON: 'Service-only deployment',
        GITHUB_STEP_SUMMARY: file,
        ...overrides,
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(diagnostic);
      expect(existsSync(file)).toBe(false);
    });
  });

  it.skipIf(process.platform === 'win32').each([0, 1])(
    'forwards the client scope and a private credential file when the CLI exits %i',
    (status) => {
      withStepDirectory((root) => {
        const profiles = '{"primary":{"token":"fixture-client-token"}}';
        const executable = path.join(root, 'google-chrome');
        writeFileSync(executable, '', { mode: 0o700 });
        const result = runStep(
          clientStep,
          root,
          {
            CLIENT_TARGET_URL: 'https://client.example/test',
            CLIENT_BINDING: 'bindings/test $ENV.json',
            CLIENT_FLOW: 'direct-order',
            CLIENT_OCCURRENCE: 'sign',
            CLI_STATUS: String(status),
            EVIDENCE_CLIENT_AUTH_PROFILES: profiles,
            EVIDENCE_ACCEPTANCE_AUTH_PROFILES: 'fixture-service-secret',
            EVIDENCE_CHROMIUM_EXECUTABLE: '',
            EXPECTED_PROFILES: profiles,
            PATH: `${root}${path.delimiter}${process.env.PATH ?? ''}`,
            RUNNER_TEMP: root,
            TEST_NODE: process.execPath,
          },
          checkClientCommand,
        );
        expect(result.status, result.stderr).toBe(status);
        const runnerArgs = result.stdout.split('\0').slice(0, -1);
        expect(runnerArgs).toEqual([
          'verify',
          'client',
          '--target=https://client.example/test',
          '--binding=bindings/test $ENV.json',
          '--flow=direct-order',
          '--occurrence=sign',
          expect.stringMatching(/^--auth-profiles=/),
          executable,
        ]);
        const credentials = runnerArgs[6]!.slice('--auth-profiles='.length);
        expect(path.dirname(credentials)).toBe(root);
        expect(existsSync(credentials)).toBe(false);
        const output = result.stdout + result.stderr;
        expect(output).not.toContain('fixture-client-token');
        expect(output).not.toContain('fixture-service-secret');
      });
    },
  );

  it.skipIf(process.platform === 'win32')(
    'leaves missing inputs and the configured browser executable to the client CLI',
    () => {
      withStepDirectory((root) => {
        const missingDriver = path.join(root, 'missing chrome');
        const result = runStep(
          clientStep,
          root,
          {
            ...clientInputs,
            CLI_STATUS: '1',
            EVIDENCE_CLIENT_AUTH_PROFILES: '',
            EVIDENCE_ACCEPTANCE_AUTH_PROFILES: 'fixture-service-secret',
            EVIDENCE_CHROMIUM_EXECUTABLE: missingDriver,
            RUNNER_TEMP: root,
          },
          checkClientCommand,
        );
        expect(result.status, result.stderr).toBe(1);
        expect(result.stdout.split('\0').slice(0, -1)).toEqual([
          'verify',
          'client',
          missingDriver,
        ]);
      });
    },
  );

  it.skipIf(
    process.platform === 'win32' || !!spawnSync('jq', ['--version']).error,
  )(
    'reads only the HTTP fuzz decision and requires exactly one boolean decision',
    () => {
      withStepDirectory((root) => {
        const reports = path.join(root, '.evidence/reports');
        const output = path.join(root, 'output');
        mkdirSync(reports, { recursive: true });
        const report = (stage: string, contractFuzz: unknown) =>
          writeFileSync(
            path.join(reports, `${stage}.json`),
            JSON.stringify({ contractFuzz }),
          );
        const decide = () =>
          runStep(decisionStep, root, { GITHUB_OUTPUT: output });
        report('client', true);
        expect(decide().status).toBe(1);
        report('acceptance', 'true');
        expect(decide().status).toBe(4);
        report('acceptance', false);
        expect(decide().status).toBe(0);
        report('acceptance', true);
        expect(decide().status).toBe(0);
        expect(readFileSync(output, 'utf8')).toBe('run=false\nrun=true\n');
        report('dod', false);
        expect(decide().status).toBe(1);
        expect(readFileSync(output, 'utf8')).toBe('run=false\nrun=true\n');
      });
    },
  );

  it('projects a workspace concurrency into both inputs and the PR fallback', () => {
    const value = parse(
      githubActionsProjector({ concurrency: 7 })[acceptanceFile]!,
    );
    for (const event of ['workflow_call', 'workflow_dispatch'])
      expect(value.on[event].inputs.concurrency).toMatchObject({
        type: 'number',
        default: 7,
      });
    expect(value.jobs.acceptance.steps.at(-3).env.FLOW_CONCURRENCY).toBe(
      "${{ format('{0}', inputs.concurrency) || '7' }}",
    );
  });

  it.each([0, 33, 1.5, '4'])(
    'rejects invalid projected concurrency %s',
    (concurrency) => {
      expect(() =>
        githubActionsProjector({ concurrency: concurrency as number }),
      ).toThrow('GITHUB_WORKFLOW_PARAMETER: concurrency');
    },
  );

  it('rejects non-boolean agent flags', () => {
    expect(() =>
      githubActionsProjector({ agentsMd: '--extra' as unknown as boolean }),
    ).toThrow('GITHUB_WORKFLOW_PARAMETER: agentsMd');
  });

  it.skipIf(process.platform === 'win32')(
    'asks the CLI to record a missing PR target',
    () => {
      expect(
        cliArgs(acceptanceSteps.at(-3), {
          TARGET_URL: '',
          BASELINE_REF: 'base-sha',
          GATE: 'dod',
          TIER: '',
          SCOPE: '',
          FLOW_CONCURRENCY: '4',
          STUB_MAP: '',
          BAIL: '',
          GITHUB_OUTPUT: 'output file',
        }),
      ).toEqual([
        'verify',
        'acceptance',
        '--baseline-workspace=.evidence-baseline',
        '--gate=dod',
        '--concurrency=4',
      ]);
    },
  );

  it.skipIf(process.platform === 'win32')(
    'preserves manual acceptance values for CLI validation',
    () => {
      expect(
        cliArgs(acceptanceSteps.at(-3), {
          TARGET_URL: 'https://test.example',
          BASELINE_REF: '',
          GATE: 'regression',
          TIER: 'derived_negative',
          SCOPE: '--literal $VALUE',
          FLOW_CONCURRENCY: '0',
          STUB_MAP: '{"sales": "https://stub.example"}',
          BAIL: 'false',
          GITHUB_OUTPUT: 'output',
        }),
      ).toEqual([
        'verify',
        'acceptance',
        '--target=https://test.example',
        '--gate=regression',
        '--tier=derived_negative',
        '--scope=--literal $VALUE',
        '--stub-map={"sales": "https://stub.example"}',
        '--no-bail',
        '--concurrency=0',
      ]);
    },
  );

  it('installs Schemathesis separately and scopes the full authorization header to verification', () => {
    const manual = fuzz.on.workflow_dispatch.inputs;
    expect(manual).toEqual(fuzz.on.workflow_call.inputs);
    expect(manual).toMatchObject({
      target_url: { type: 'string', required: true },
      max_examples: { type: 'number', default: 25 },
      seed: { type: 'string' },
      mode: { type: 'string', default: 'negative' },
      auth_header: { type: 'string' },
    });
    expect(fuzz.on.workflow_call.secrets).toEqual({
      EVIDENCE_FUZZ_AUTH_HEADER: { required: false },
    });
    const [install, verify] = fuzzSteps.slice(-3, -1);
    expect(install.run).toBe("python -m pip install 'schemathesis==4.35.0'");
    expect(verify.env.EVIDENCE_FUZZ_AUTH_HEADER).toBe(
      '${{ secrets.EVIDENCE_FUZZ_AUTH_HEADER || inputs.auth_header }}',
    );
    expect(verify.run).not.toContain('EVIDENCE_FUZZ_AUTH_HEADER');
  });

  it.skipIf(process.platform === 'win32')(
    'forwards contract fuzz inputs without shell rewriting',
    () => {
      expect(
        cliArgs(fuzzSteps.at(-2), {
          TARGET_URL: 'https://test.example',
          MAX_EXAMPLES: '0',
          MODE: 'all',
          SEED: '',
        }),
      ).toEqual([
        'verify',
        'contract-fuzz',
        '--target=https://test.example',
        '--max-examples=0',
        '--mode=all',
      ]);
    },
  );

  it.each([
    [contractFile, contractSteps],
    [acceptanceFile, acceptanceSteps],
    [fuzzFile, fuzzSteps],
  ])(
    'uploads this run’s reports on success and failure and fails on missing files in %s',
    (_, steps) => {
      const upload = steps.at(-1);
      expect(upload).toMatchObject({
        if: "always() && steps.clear-reports.outcome == 'success'",
        uses: 'actions/upload-artifact@v4',
        with: { 'include-hidden-files': true, 'if-no-files-found': 'error' },
      });
      expect(upload.with.path.trim().split('\n')).toEqual([
        '.evidence/reports/*.json',
        '.evidence/reports/*.md',
        '.evidence/reports/*.xml',
        '.evidence/reports/*.sarif',
      ]);
      expect(
        steps.some(
          (step: Record<string, unknown>) => 'continue-on-error' in step,
        ),
      ).toBe(false);
    },
  );

  it.skipIf(process.platform === 'win32').each([
    [contractFile, contractSteps],
    [acceptanceFile, acceptanceSteps],
    ['client job', clientSteps],
    [fuzzFile, fuzzSteps],
  ])(
    'clears stale reports before verification and rejects a symlinked evidence root in %s',
    (_, steps) => {
      const root = mkdtempSync(
        path.join(tmpdir(), 'evidence-workflow-reports-'),
      );
      try {
        const evidence = path.join(root, '.evidence');
        const reports = path.join(evidence, 'reports');
        mkdirSync(reports, { recursive: true });
        writeFileSync(path.join(reports, 'old.json'), '{}');
        const run = () =>
          execFileSync(
            'bash',
            ['--noprofile', '--norc', '-eo', 'pipefail', '-c', steps[1].run],
            { cwd: root },
          );
        expect(steps[1].id).toBe('clear-reports');
        run();
        expect(existsSync(reports)).toBe(false);
        const outside = path.join(root, 'other');
        mkdirSync(path.join(outside, 'reports'), { recursive: true });
        rmSync(evidence, { recursive: true });
        symlinkSync(outside, evidence, 'dir');
        expect(run).toThrow();
        expect(existsSync(path.join(outside, 'reports'))).toBe(true);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  );
});
