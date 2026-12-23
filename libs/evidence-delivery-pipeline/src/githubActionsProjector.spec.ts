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
const fuzzSteps = fuzz.jobs['contract-fuzz'].steps;
const decisionStep = acceptanceSteps.find(
  (step: { id?: string }) => step.id === 'decision',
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

function runStep(step: RunStep, cwd: string, env: Record<string, string>) {
  const result = spawnSync(
    'bash',
    ['--noprofile', '--norc', '-eo', 'pipefail', '-c', step.run],
    { cwd, encoding: 'utf8', env: { ...process.env, ...env } },
  );
  if (result.error) throw result.error;
  return result;
}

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
    [fuzzFile, fuzzSteps],
  ])('uses only the pinned npm installation in %s', (_, steps) => {
    for (const step of steps) {
      if (step.uses === 'actions/checkout@v4') {
        expect(step.with['persist-credentials']).toBe(false);
        expect(step.with.repository).toBeUndefined();
      }
      if (step.run) expect(step.run).not.toContain('${{');
    }
    expect(
      steps.find((step: RunStep) => step.run?.includes('npm install')).run,
    ).toBe(
      contractSteps.find((step: RunStep) => step.run?.includes('npm install'))
        .run,
    );
  });

  it.skipIf(process.platform === 'win32')(
    'rejects invalid pins, mismatched CLIs and missing platform packages before verification',
    () => {
      withStepDirectory((root) => {
        const install = contractSteps.find((step: RunStep) =>
          step.run?.includes('npm install'),
        );
        const pathFile = path.join(root, 'path');
        const run = (pin: string, version = '1.2.3') => {
          writeFileSync(path.join(root, '.evidence-cli-version'), pin);
          return runStep(
            { run: 'npm() { echo "$@"; }\n' + install.run },
            root,
            {
              RUNNER_TEMP: root,
              GITHUB_PATH: pathFile,
              VERSION: version,
            },
          );
        };
        for (const bad of [
          '',
          'latest',
          '1.2',
          '^1.2.3',
          '1.2.3-01',
          '1.2.3+build',
          '1.2.3\n2.0.0',
        ]) {
          const result = run(bad);
          expect(result.status).toBe(1);
          expect(result.stderr).toContain('Expected an exact CLI SemVer');
          expect(result.stdout).toBe('');
        }
        const bin = path.join(root, 'evidence-cli/bin');
        mkdirSync(bin, { recursive: true });
        writeFileSync(
          path.join(bin, 'evidence'),
          '#!/bin/sh\necho "evidence/$VERSION"\n',
          { mode: 0o755 },
        );
        expect(run('1.2.3', '1.2.2').stderr).toContain(
          'Expected evidence/1.2.3',
        );
        writeFileSync(
          path.join(bin, '../package.json'),
          JSON.stringify({ dependencies: { '@oasdiff/oasdiff': '1.46.0' } }),
        );
        const missing = run('1.2.3\n');
        expect(missing.status).toBe(1);
        expect(missing.stderr).toContain('@oasdiff/oasdiff');
        const pack = path.join(bin, '../node_modules/@oasdiff/oasdiff/bin');
        mkdirSync(pack, { recursive: true });
        const launcher = path.join(pack, 'oasdiff.js');
        writeFileSync(launcher, 'console.log("oasdiff version 1.2.3")');
        expect(run('1.2.3').stderr).toContain('Expected oasdiff 1.46.0');
        expect(existsSync(pathFile)).toBe(false);
        writeFileSync(
          launcher,
          'if (process.argv[2] === "--version") console.log("oasdiff version 1.46.0")',
        );
        const ok = run('1.2.3\n');
        expect(ok.status, ok.stderr).toBe(0);
        expect(ok.stdout).toContain('@evidence-modeling/cli@1.2.3');
        expect(readFileSync(pathFile, 'utf8').trim()).toBe(bin);
      });
    },
  );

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

  it('limits deployment credentials to the service verification step and the fuzz job', () => {
    expect(Object.keys(acceptance.jobs)).toEqual([
      'acceptance',
      'contract-fuzz',
    ]);
    expect(acceptance.on.workflow_call.secrets).toEqual({
      EVIDENCE_ACCEPTANCE_AUTH_PROFILES: { required: false },
      EVIDENCE_FUZZ_AUTH_HEADER: { required: false },
    });
    const consumers = acceptanceSteps.filter(
      (step: { env?: Record<string, string> }) =>
        Object.values(step.env ?? {}).some((value) =>
          value.includes('secrets.'),
        ),
    );
    expect(consumers.map(({ id }: { id: string }) => id)).toEqual(['verify']);
  });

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
        report('contract', true);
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
