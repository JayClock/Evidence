import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { workflowMarker } from '@evidence/model-io';
import { renderGithubWorkflows } from './githubWorkflows.js';

describe('generated GitHub workflows', () => {
  it('compares exactly one published OpenAPI entry on pull requests', () => {
    const files = renderGithubWorkflows();
    const gate = files['evidence-contract-gate.yml']!;
    expect(gate.split('\n')[0]).toBe(workflowMarker);
    const workflow = parse(gate);
    expect(Object.keys(workflow.jobs)).toEqual([
      'model-and-sync',
      'contract-diff',
    ]);
    expect(workflow.jobs['contract-diff']).toMatchObject({
      if: "github.event_name == 'pull_request'",
      steps: expect.arrayContaining([
        expect.objectContaining({
          name: 'Require the published OpenAPI baseline',
          run: expect.stringMatching(/OPENAPI_BASELINE_MISSING[\s\S]*exit 1/),
        }),
        expect.objectContaining({
          uses: 'oasdiff/oasdiff-action/breaking@v0',
          with: {
            base: '.evidence-baseline/.evidence/delivery/release/openapi.json',
            revision: '.evidence/delivery/release/openapi.json',
            'allow-external-refs': false,
            'fail-on': 'WARN',
            review: false,
          },
        }),
      ]),
    });
    expect(workflow.jobs['contract-diff']).not.toHaveProperty('strategy');
  });

  it.each([
    ['evidence-contract-gate.yml', 'model-and-sync', 'evidence check --strict'],
    ['evidence-acceptance.yml', 'acceptance', 'evidence test'],
  ])(
    'pins the npm CLI in %s and honors an explicit source ref',
    (file, job, invocation) => {
      const steps = parse(renderGithubWorkflows()[file]!).jobs[job].steps;
      const source =
        "vars.EVIDENCE_CLI_VERSION == '' || vars.EVIDENCE_FRAMEWORK_REF != ''";
      const published =
        "vars.EVIDENCE_CLI_VERSION != '' && vars.EVIDENCE_FRAMEWORK_REF == ''";
      expect(steps).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'Check out Evidence', if: source }),
          expect.objectContaining({
            name: 'Build Evidence CLI',
            if: source,
            run: expect.stringContaining('pnpm nx build cli'),
          }),
          expect.objectContaining({
            uses: 'actions/cache@v4',
            if: published,
            with: expect.objectContaining({ path: '~/.npm' }),
          }),
          expect.objectContaining({
            name: 'Install the pinned Evidence CLI',
            if: published,
            env: { CLI_VERSION: '${{ vars.EVIDENCE_CLI_VERSION }}' },
            run: expect.stringContaining(
              '"@jayclock/evidence-cli@$CLI_VERSION"',
            ),
          }),
          expect.objectContaining({
            name: 'Add Evidence CLI to PATH',
            run: expect.stringContaining('$GITHUB_PATH'),
          }),
          expect.objectContaining({ run: expect.stringContaining(invocation) }),
        ]),
      );
    },
  );

  it('provides reusable and manual inputs without shell interpolation of workflow expressions', () => {
    const content = renderGithubWorkflows()['evidence-acceptance.yml']!;
    expect(content.split('\n')[0]).toBe(workflowMarker);
    const workflow = parse(content);
    expect(workflow.on).toHaveProperty('pull_request');
    for (const trigger of ['workflow_call', 'workflow_dispatch']) {
      expect(workflow.on[trigger].inputs).toMatchObject({
        target_url: { required: true, type: 'string' },
        scope: { type: 'string' },
        gate: { type: 'string' },
        tier: { type: 'string' },
        bail: { type: 'string' },
        baseline_ref: { type: 'string' },
        concurrency: { default: 4, type: 'number' },
      });
    }
    const acceptance = workflow.jobs.acceptance;
    expect(acceptance.if).toContain('vars.EVIDENCE_ACCEPTANCE_TARGET_URL');
    expect(acceptance.env.TARGET_URL).toBe(
      '${{ inputs.target_url || vars.EVIDENCE_ACCEPTANCE_TARGET_URL }}',
    );
    expect(acceptance.env.BASELINE_REF).toContain(
      'github.event.pull_request.base.sha',
    );
    expect(acceptance.steps[1]).toMatchObject({
      with: { ref: '${{ env.BASELINE_REF }}', path: '.evidence-baseline' },
    });
    const [smoke, dod, authored, derived] = acceptance.steps.slice(-4);
    expect(smoke).toMatchObject({
      if: "env.GATE == 'dod'",
      run: expect.stringContaining('--tier smoke --bail'),
    });
    expect(dod.if).toBe("env.GATE == 'dod' && env.TIER != 'smoke'");
    expect(dod.run).toContain('--gate "$GATE"');
    expect(dod.run).toContain('--baseline-workspace .evidence-baseline');
    expect(authored.run).toContain(
      '--tier smoke --tier happy --tier rule_counterexample',
    );
    expect(derived.run).toContain('--tier derived_negative');
    expect(derived.run).toContain('--no-bail');
    for (const step of [smoke, dod, authored, derived]) {
      expect(step.run).toContain('"${args[@]}"');
      expect(step.run).not.toContain('${{');
    }
    expect(workflow.jobs['contract-fuzz']).toMatchObject({
      needs: 'acceptance',
      uses: './.github/workflows/evidence-contract-fuzz.yml',
    });
  });

  it('renders a managed contract fuzz workflow with runtime inputs and failure artifacts', () => {
    const files = renderGithubWorkflows();
    expect(Object.keys(files)).toEqual([
      'evidence-contract-gate.yml',
      'evidence-acceptance.yml',
      'evidence-contract-fuzz.yml',
    ]);
    const content = files['evidence-contract-fuzz.yml']!;
    expect(content.split('\n')[0]).toBe(workflowMarker);
    const workflow = parse(content);
    for (const trigger of ['workflow_call', 'workflow_dispatch']) {
      expect(workflow.on[trigger].inputs).toMatchObject({
        target_url: { type: 'string', required: true },
        max_examples: { type: 'number', default: 25 },
        seed: { type: 'string' },
        mode: { type: 'string', default: 'negative' },
        auth_header: { type: 'string' },
      });
    }
    const [prepare, run, upload] =
      workflow.jobs['contract-fuzz'].steps.slice(-3);
    expect(prepare.env.AUTH_HEADER).toBe(
      '${{ secrets.EVIDENCE_FUZZ_AUTH_HEADER || inputs.auth_header }}',
    );
    expect(prepare.run).not.toContain('${{');
    expect(prepare.run).toContain(
      'schema=.evidence/delivery/release/openapi.json',
    );
    expect(run).toMatchObject({
      uses: 'schemathesis/action@v3',
      with: {
        schema: '${{ steps.contract.outputs.schema }}',
        'base-url': '${{ inputs.target_url }}',
        args: expect.stringContaining(
          '--report-junit-path contract-fuzz-report/junit.xml',
        ),
      },
    });
    expect(run.with.args).not.toContain('${{');
    expect(content).not.toContain('.evidence-toolchain');
    expect(upload).toMatchObject({
      if: 'always()',
      uses: 'actions/upload-artifact@v4',
    });
  });
});
