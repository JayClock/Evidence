import {
  requireDefaultProduct,
  verificationStages,
  type ValidationReport,
  type VerificationPlan,
} from '@evidence/acceptance-compiler';
import {
  checkWorkspacePath,
  entryAt,
  readWorkspaceFile,
  workspacePaths,
  withStagedOutputs,
} from '@evidence/model-io';
import { mkdtempSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { AcceptanceReport } from './acceptanceReport.js';
import { withWorkspaceLease } from './lease.js';

export interface VerificationResult {
  plan: VerificationPlan;
  validation: ValidationReport;
  acceptance?: AcceptanceReport;
  contractFuzz?: boolean;
  schemathesis?: { summary: unknown; junit: string };
}

const extensions = {
  json: 'json',
  markdown: 'md',
  junit: 'xml',
  sarif: 'sarif',
} as const;
type FileFormat = keyof typeof extensions;
type ReportFormat = FileFormat | 'terminal';
const fileFormats = Object.keys(extensions) as FileFormat[];
const staticTasks: Partial<
  Record<ValidationReport['data']['items'][number]['taskId'], true>
> = {
  'model-check': true,
  'managed-artifacts': true,
  'api-compatibility': true,
  'implementation-assets': true,
};
type LocatedFinding = ValidationReport['data']['findings'][number] & {
  uri: string;
};

function locatedFindings({
  plan,
  validation,
}: VerificationResult): LocatedFinding[] {
  const staticStage =
    plan.data.stage === 'contract' ||
    plan.data.stage === 'implementation-assets';
  return validation.data.findings.flatMap((finding) => {
    const { file, taskId } = finding;
    if (!file || !(taskId ? staticTasks[taskId] : staticStage)) return [];
    const portable = file.replace(/\\/g, '/');
    const drive = /^[a-z]:\//i.test(portable) ? portable.slice(0, 2) : '';
    if (
      (!drive && /^[a-z][\w+.-]*:/i.test(portable)) ||
      portable.startsWith('//')
    )
      return [];
    const uri = portable
      .slice(drive.length)
      .split('/')
      .map(encodeURIComponent)
      .join('/');
    return [
      {
        ...finding,
        uri: drive
          ? `file:///${drive}${uri}`
          : uri.startsWith('/')
            ? `file://${uri}`
            : uri,
      },
    ];
  });
}

interface ReportApplicability {
  id: string;
  implementation: { id: string; version: string };
  applicable: boolean;
  reason: string;
}
type Formats = Record<FileFormat, ReportApplicability>;

function applicability(
  format: FileFormat,
  result: VerificationResult,
  hasLocations: boolean,
): ReportApplicability {
  const { items, disposition } = result.validation.data;
  const client = result.plan.data.stage === 'client';
  const id = `report.verification.${format}`;
  const product = requireDefaultProduct('report', id, `verification.${format}`);
  if (
    product.format !== format ||
    product.applicability !==
      (format === 'sarif' ? 'located-static-findings' : 'verification-result')
  )
    throw new Error(
      `DEFAULT_PRODUCT_REGISTRATION: ${id} has a mismatched report format`,
    );
  const inapplicable =
    format === 'sarif' && !hasLocations && !client
      ? 'No located static findings'
      : format === 'junit' && items.length === 0 && disposition.allowContinue
        ? 'No verification cases or blocking outcome to report'
        : undefined;
  return {
    id,
    implementation: product.implementation,
    applicable: inapplicable === undefined,
    reason:
      inapplicable ??
      (format === 'sarif' && !client
        ? 'Located static findings recorded'
        : 'Verification result recorded'),
  };
}

const redacted = '[REDACTED]';
const credentialKey =
  /^(?:authorization|proxyauthorization|cookie|setcookie|xevidencerole|xevidenceactor|password|passwd|clientsecret|secret|credentials?|authprofiles|(?:x)?apikey|(?:access|refresh|id|bearer|x?auth|session|x?csrf)?token)$/i;
const isCredential = (key: string) =>
  credentialKey.test(key.replace(/[-_]/g, ''));

function redactText(value: string) {
  return value
    .replace(
      /(^|[\s"'`(])((?:\.{0,2}\/|[\w.-]+\/)[^\s"'<>`?#]*)[?#][^\s"'<>`]*/g,
      '$1$2',
    )
    .replace(
      /https?:\/\/[^\s"'<>`]+/gi,
      (url) =>
        url.replace(/^(https?:\/\/)[^/?#]+@/i, '$1').split(/[?#]/, 1)[0]!,
    )
    .replace(/(\b(?:Bearer|Basic)\s+)[\w+/=.-]+/gi, `$1${redacted}`)
    .replace(
      /(\b(?:authorization|proxy-authorization|cookie|set-cookie|x-evidence-(?:role|actor))\s*:\s*)[^\r\n]+/gi,
      `$1${redacted}`,
    )
    .replace(
      /(\b(?:authorization|proxy-authorization|cookie|set-cookie|x[-_]?evidence[-_]?(?:role|actor)|password|passwd|client[-_]?secret|secret|(?:x[-_]?)?api[-_]?key|(?:(?:access|refresh|id|bearer|x[-_]?auth|auth|session|x[-_]?csrf|csrf)[-_]?)?token)["']?\s*[:=]\s*)(\[REDACTED\]|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;&}\]]+)/gi,
      (_match, label: string, secret: string) => {
        const quote =
          secret.startsWith('"') || secret.startsWith("'") ? secret[0] : '';
        return `${label}${quote}${redacted}${quote}`;
      },
    );
}

function reportJson(value: unknown, space?: number) {
  return JSON.stringify(
    value,
    (key, entry: unknown) => {
      if (isCredential(key)) return redacted;
      if (key === 'href' && typeof entry === 'string')
        return redactText(entry.split(/[?#]/, 1)[0]!);
      return typeof entry === 'string' ? redactText(entry) : entry;
    },
    space,
  );
}

// Schemathesis emits ElementTree XML with double-quoted attributes. Redact
// values separately so diagnostic text cannot consume a closing tag.
function redactJUnit(document: string) {
  return document.replace(/<[^>]+>|[^<]+/g, (part) =>
    part.startsWith('<')
      ? part.replace(
          /="([^"]*)"/g,
          (_, value: string) => `="${redactText(value)}"`,
        )
      : redactText(part),
  );
}

function acceptanceEvidence(acceptance: AcceptanceReport): AcceptanceReport {
  const {
    input,
    passed,
    targetUrl,
    asOf,
    totalDurationMs,
    gate,
    pending,
    suites,
  } = acceptance;
  return {
    input,
    passed,
    targetUrl,
    asOf,
    totalDurationMs,
    gate,
    pending,
    suites: suites.map((suite) => {
      const {
        suitePath,
        planDigest,
        targetUrl,
        passed,
        totalDurationMs,
        gate,
        selectedFlowCount,
        tiers,
        origins,
        emptyReason,
        skippedDerivations,
      } = suite;
      return {
        suitePath,
        planDigest,
        targetUrl,
        passed,
        totalDurationMs,
        gate,
        selectedFlowCount,
        tiers,
        origins,
        emptyReason,
        skippedDerivations,
        // Runner observations can also carry transport values such as raw response bodies.
        steps: suite.steps.map(
          ({
            id,
            flow,
            tier,
            name,
            occurrenceId,
            method,
            url,
            status,
            expectedStatus,
            passed,
            skipped,
            skipReason,
            errored,
            durationMs,
            assertions,
            failureDetails,
            driftIssues,
          }) => ({
            id,
            flow,
            tier,
            name,
            occurrenceId,
            method,
            url,
            status,
            expectedStatus,
            passed,
            skipped,
            skipReason,
            errored,
            durationMs,
            failureDetails,
            driftIssues,
            assertions: assertions.map(
              ({
                path,
                obligationId,
                initiatingOccurrenceId,
                expected,
                actual,
                passed,
              }) => {
                const sensitive = path
                  .split(/[.\s/[\]"':]+/)
                  .some(isCredential);
                return {
                  path,
                  obligationId,
                  initiatingOccurrenceId,
                  passed,
                  expected: sensitive ? redacted : expected,
                  actual: sensitive ? redacted : actual,
                };
              },
            ),
          }),
        ),
      };
    }),
  };
}

type Summary = Readonly<
  Record<string, string | number | boolean | AcceptanceReport['input']>
>;

function summarize(
  { plan, validation }: VerificationResult,
  acceptance?: AcceptanceReport,
): Summary {
  const { stage, candidate, baseline, client } = plan.data;
  const {
    conclusion,
    disposition,
    coverage,
    scope,
    executedSide,
    planDigest,
    runId,
    validatorId,
    implementationVersion,
    completion,
    startedAt,
    endedAt,
    target,
  } = validation.data;
  const pending = conclusion === 'failed' && disposition.allowContinue;
  return {
    status:
      conclusion === 'error'
        ? 'ERROR'
        : coverage.executed === 0
          ? 'NOT RUN'
          : pending
            ? 'PENDING'
            : conclusion.toUpperCase(),
    stage,
    conclusion,
    completion,
    passed: conclusion === 'passed',
    pending,
    allowContinue: disposition.allowContinue,
    reason: disposition.reason,
    required: coverage.required,
    executed: coverage.executed,
    passedObligations: coverage.passed,
    candidate: candidate.inputDigest,
    ...(baseline && { baseline: baseline.inputDigest }),
    executedSide,
    selectionDigest: scope.selectionDigest,
    planDigest,
    runId,
    validatorId,
    implementationVersion,
    startedAt,
    endedAt,
    target,
    ...(client && {
      specificationDigest: client.specificationDigest,
      bindingDigest: client.bindingDigest,
      clientBuildId: client.build?.id,
      clientBuildVersion: client.build?.version,
      clientBuildDigest: client.build?.digest,
    }),
    ...(acceptance?.input && { acceptanceIdentity: acceptance.input }),
    ...(acceptance && {
      executedHttpSteps: acceptance.suites.reduce(
        (total, suite) =>
          total + suite.steps.filter(({ skipped }) => !skipped).length,
        0,
      ),
    }),
  };
}

function acceptanceDetails(acceptance: AcceptanceReport) {
  return [
    `Target: ${acceptance.targetUrl}`,
    ...(acceptance.asOf ? [`Logical clock: ${acceptance.asOf}`] : []),
    `Duration: ${acceptance.totalDurationMs}ms`,
    ...acceptance.suites.flatMap((suite) => [
      `Suite: ${suite.suitePath}`,
      ...(suite.selectedFlowCount === undefined
        ? []
        : [`Selected flows: ${suite.selectedFlowCount}`]),
      ...(suite.emptyReason ? [suite.emptyReason] : []),
      ...Object.entries(suite.tiers).map(
        ([tier, counts]) =>
          `${tier}: ${counts.passed} passed, ${counts.failed} failed, ${counts.skipped} skipped, ${counts.total} flows`,
      ),
      ...Object.entries(suite.origins ?? {}).map(
        ([origin, counts]) =>
          `${origin}: ${counts.passed}/${counts.total} flows passed`,
      ),
      ...(suite.skippedDerivations ?? []).map(
        ({ rule, sourceFlowId, sourceStepRef, reason }) =>
          `SKIPPED ${rule} (${sourceFlowId} / ${sourceStepRef}): ${reason}`,
      ),
      ...suite.steps.flatMap((step) => [
        `${step.skipped ? 'SKIPPED' : step.passed ? 'PASS' : 'FAIL'} ${step.tier} ${step.flow} / ${step.name} [${step.method || 'HTTP'} ${step.status ?? '-'}] ${step.url} (${step.durationMs}ms)`,
        ...(step.skipReason ? [step.skipReason] : []),
        ...(step.failureDetails ? [step.failureDetails] : []),
        ...(step.driftIssues ?? []).map(
          (issue) => `DRIFT ${issue.type} ${issue.path}: ${issue.message}`,
        ),
        ...step.assertions
          .filter(({ passed }) => !passed)
          .map(
            (check) =>
              `Assert ${check.path} — Expected: ${reportJson(check.expected) ?? 'undefined'}. Received: ${reportJson(check.actual) ?? 'undefined'}`,
          ),
      ]),
    ]),
  ];
}

type EvidenceReceipt = ValidationReport['data']['evidence'][number];
type Finding = ValidationReport['data']['findings'][number];
type ClientSelection = NonNullable<
  VerificationPlan['data']['client']
>['selection'][number];

interface ClientObservation {
  item: ValidationReport['data']['items'][number];
  selection?: ClientSelection;
  receipt?: EvidenceReceipt;
}

interface ClientProjection {
  evidence: EvidenceReceipt[];
  findings: Finding[];
  observations: ClientObservation[];
}

function projectClient({
  plan,
  validation,
}: VerificationResult): ClientProjection {
  const evidence = validation.data.evidence.map(
    ({
      client,
      evidenceId,
      executedSide,
      obligationId,
      observation,
      occurrence,
      planDigest,
      runId,
      taskId,
    }) => ({
      evidenceId,
      executedSide,
      obligationId,
      observation,
      occurrence,
      planDigest,
      runId,
      taskId,
      // Persist only the checked observation fields, never browser artifacts.
      ...(client && {
        client: {
          sceneId: client.sceneId,
          observationRef: client.observationRef,
          buildDigest: client.buildDigest,
          actual: client.actual,
          fields: client.fields,
          status: client.status,
        },
      }),
    }),
  );
  const receipts = new Map(
    evidence.map((receipt) => [receipt.evidenceId, receipt]),
  );
  const selected = new Map(
    plan.data.client?.selection.map((entry) => [entry.obligationId, entry]),
  );
  const observations = validation.data.items.map((item) => ({
    item,
    selection: selected.get(item.obligationId),
    receipt: item.evidenceId ? receipts.get(item.evidenceId) : undefined,
  }));
  const findings = validation.data.findings.map(({ code, taskId, reason }) => ({
    code,
    taskId,
    reason,
  }));
  return { evidence, findings, observations };
}

function itemDetails({
  taskId,
  obligationId,
  observation,
  code,
  reason,
}: ValidationReport['data']['items'][number]) {
  return `${taskId} / ${obligationId}: ${observation} (${code})${reason ? ` — ${reason}` : ''}`;
}

function clientDetails({ item, selection, receipt }: ClientObservation) {
  const identity = selection
    ? [
        `Scene: ${selection.sceneId}`,
        `Observation: ${selection.observationRef}`,
        `Occurrence: ${selection.occurrence.flowId} / ${selection.occurrence.occurrenceId}`,
      ]
    : [];
  const observed = receipt?.client;
  return [
    itemDetails(item),
    ...identity,
    ...(receipt ? [`Evidence: ${receipt.evidenceId}`] : []),
    ...(observed?.actual === undefined ? [] : [`Actual: ${observed.actual}`]),
    ...(observed?.fields
      ? [`Submitted fields: ${reportJson(observed.fields)}`]
      : []),
    ...(observed?.status === undefined
      ? []
      : [`HTTP status: ${observed.status}`]),
  ].join(' | ');
}

function validationDetails(
  { plan, validation }: VerificationResult,
  client?: ClientProjection,
) {
  const { items, findings } = validation.data;
  return [
    ...plan.data.tasks.map(
      ({ taskId, applicability, reason }) =>
        `${taskId}: ${applicability}${reason ? ` — ${reason}` : ''}`,
    ),
    ...(client
      ? client.observations.map(clientDetails)
      : items.map(itemDetails)),
    ...(client?.findings ?? findings).map(
      ({ code, reason, file }) =>
        `${code}${file ? ` (${file})` : ''}: ${reason}`,
    ),
  ];
}

function clientSarif({ findings, observations }: ClientProjection) {
  return [
    ...observations.map(({ item, selection, receipt }) => {
      const kind =
        item.observation === 'passed'
          ? 'pass'
          : item.observation === 'failed' || item.observation === 'error'
            ? 'fail'
            : 'open';
      return {
        ruleId: item.code,
        kind,
        level: kind === 'fail' ? 'error' : 'none',
        message: { text: item.reason ?? item.code },
        ...(selection && {
          locations: [
            {
              logicalLocations: [
                {
                  name: selection.observationRef,
                  fullyQualifiedName: `${selection.sceneId}/${selection.observationRef}`,
                },
              ],
            },
          ],
        }),
        properties: {
          taskId: item.taskId,
          obligationId: item.obligationId,
          observation: item.observation,
          ...(selection && {
            sceneId: selection.sceneId,
            observationRef: selection.observationRef,
            occurrence: selection.occurrence,
          }),
          ...(receipt && {
            evidenceId: receipt.evidenceId,
            client: receipt.client,
          }),
        },
      };
    }),
    ...findings.map(({ code, reason, taskId }) => ({
      ruleId: code,
      message: { text: reason },
      ...(taskId && { properties: { taskId } }),
    })),
  ];
}

const terminalText = (value: string) =>
  redactText(value).replace(
    /[\p{Cc}\u2028\u2029]/gu,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
const xml = (value: string) =>
  redactText(value)
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
const markdown = (value: string) =>
  xml(value)
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\\`*_[\]~]/g, '\\$&');

function summaryEntries(summary: Summary) {
  return Object.entries(summary)
    .filter(([, value]) => value !== undefined)
    .map(
      ([key, value]) =>
        [
          key,
          typeof value === 'object' ? reportJson(value) : String(value),
        ] as const,
    );
}

function renderText(
  result: VerificationResult,
  summary: Summary,
  { formats, acceptance, client }: Projection,
  asMarkdown: boolean,
) {
  const labels: Record<string, string> = {
    executed: 'Executed obligations',
    executedHttpSteps: 'Executed HTTP steps',
    allowContinue: 'Policy allows continuation',
    clientBuildId: 'Client build ID',
  };
  const sections: [string, string[]][] = [
    [
      'Summary',
      summaryEntries(summary).map(([key, value]) => {
        const label =
          labels[key] ??
          key[0]!.toUpperCase() +
            key
              .slice(1)
              .replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
        return `${label}: ${value}`;
      }),
    ],
    [
      'Formats',
      fileFormats.map(
        (format) =>
          `${format}: ${formats[format].applicable ? 'applicable' : 'not applicable'} — ${formats[format].reason}`,
      ),
    ],
    [
      client ? 'Client acceptance' : 'Validation',
      validationDetails(result, client),
    ],
  ];
  if (!client)
    sections.push([
      'HTTP acceptance',
      acceptance
        ? acceptanceDetails(acceptance)
        : result.plan.data.tasks.some(
              (task) => task.taskId === 'acceptance' && task.required,
            )
          ? [result.validation.data.disposition.reason]
          : ['Not applicable — no HTTP acceptance task'],
    ]);
  return [
    `${asMarkdown ? '# ' : ''}Evidence ${summary.stage} verification`,
    ...sections.flatMap(([heading, lines]) => [
      '',
      `${asMarkdown ? '## ' : ''}${heading}`,
      ...(asMarkdown ? [''] : []),
      ...lines.map((line) =>
        asMarkdown ? `- ${markdown(line)}` : `  ${terminalText(line)}`,
      ),
    ]),
  ].join('\n');
}

function junit(
  result: VerificationResult,
  summary: Summary,
  { formats, acceptance, client }: Projection,
) {
  const format = formats.junit;
  const { items, conclusion, disposition } = result.validation.data;
  const cases: string[] = [];
  let failures = 0;
  let errors = 0;
  let skipped = 0;
  for (const { taskId, obligationId, observation, code, reason } of items) {
    const message = `message="${xml(code)}"`;
    const detail = xml(reason ?? code);
    let outcome = '';
    switch (observation) {
      case 'failed':
        failures++;
        outcome = `<failure ${message}>${detail}</failure>`;
        break;
      case 'error':
        errors++;
        outcome = `<error ${message}>${detail}</error>`;
        break;
      case 'skipped':
      case 'missing':
        skipped++;
        outcome = `<skipped ${message}>${detail}</skipped>`;
        break;
    }
    cases.push(
      `<testcase classname="${xml(taskId)}" name="${xml(obligationId)}">${outcome}</testcase>`,
    );
  }
  // A plan-level blocker may have no executed case to carry its outcome.
  if (
    !disposition.allowContinue &&
    (conclusion === 'error'
      ? errors === 0
      : conclusion === 'incomplete' ||
        (conclusion === 'failed' && failures === 0))
  ) {
    const element = conclusion === 'failed' ? 'failure' : 'error';
    if (element === 'failure') failures++;
    else errors++;
    cases.push(
      `<testcase classname="evidence.verification" name="Verification"><${element} message="${conclusion}">${xml(disposition.reason)}</${element}></testcase>`,
    );
  }
  const counts = `tests="${cases.length}" failures="${failures}" errors="${errors}" skipped="${skipped}"`;
  const properties = [
    ...summaryEntries(summary),
    ['applicability', format.applicable ? 'applicable' : 'not applicable'],
    ['applicabilityReason', format.reason],
  ] as const;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuites ${counts}>`,
    `<testsuite name="Evidence ${summary.stage}" ${counts}>`,
    `<properties>${properties.map(([key, value]) => `<property name="evidence.${key}" value="${xml(value)}"/>`).join('')}</properties>`,
    ...cases,
    `<system-out>${xml([...validationDetails(result, client), ...(acceptance ? acceptanceDetails(acceptance) : [])].join('\n'))}</system-out>`,
    '</testsuite>',
    '</testsuites>',
  ].join('\n');
}

interface Projection {
  locations: LocatedFinding[];
  formats: Formats;
  acceptance?: AcceptanceReport;
  client?: ClientProjection;
}

function project(result: VerificationResult): Projection {
  const client =
    result.plan.data.stage === 'client' ? projectClient(result) : undefined;
  const locations = client ? [] : locatedFindings(result);
  const formats: Formats = {
    json: applicability('json', result, locations.length > 0),
    markdown: applicability('markdown', result, locations.length > 0),
    junit: applicability('junit', result, locations.length > 0),
    sarif: applicability('sarif', result, locations.length > 0),
  };
  const acceptance =
    !client && result.acceptance
      ? acceptanceEvidence(result.acceptance)
      : undefined;
  return { locations, formats, acceptance, client };
}

function render(
  result: VerificationResult,
  projection: Projection,
  format: ReportFormat,
): string {
  const { locations, formats, acceptance, client } = projection;
  if (format === 'json') {
    const { plan, validation, contractFuzz } = result;
    // Keep the checked plan and its identity intact. Report diagnostics and take
    // browser evidence from the observation projection.
    const { findings, items, disposition } = validation.data;
    const safeValidation = {
      ...validation,
      data: {
        ...validation.data,
        ...(client && { evidence: client.evidence }),
        findings: (client?.findings ?? findings).map((finding) => ({
          ...finding,
          reason: redactText(finding.reason),
        })),
        items: items.map((item) =>
          item.reason ? { ...item, reason: redactText(item.reason) } : item,
        ),
        disposition: { ...disposition, reason: redactText(disposition.reason) },
      },
    };
    return JSON.stringify(
      {
        plan,
        validation: safeValidation,
        contractFuzz: client ? false : contractFuzz,
        acceptance: acceptance ? JSON.parse(reportJson(acceptance)) : null,
        formats,
      },
      null,
      2,
    );
  }
  const summary = summarize(result, acceptance);
  switch (format) {
    case 'markdown':
    case 'terminal':
      return renderText(result, summary, projection, format === 'markdown');
    case 'junit':
      return junit(result, summary, projection);
    case 'sarif':
      return reportJson(
        {
          $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
          version: '2.1.0',
          runs: [
            {
              tool: {
                driver: {
                  name: 'Evidence',
                  version: formats.sarif.implementation.version,
                },
              },
              properties: { ...summary, format: formats.sarif },
              results: client
                ? clientSarif(client)
                : locations.map(({ code, reason, taskId, uri }) => ({
                    ruleId: code,
                    message: { text: reason },
                    locations: [
                      { physicalLocation: { artifactLocation: { uri } } },
                    ],
                    ...(taskId && { properties: { taskId } }),
                  })),
            },
          ],
        },
        2,
      );
  }
}

export function renderVerificationReport(
  result: VerificationResult,
  format: ReportFormat,
): string {
  return render(result, project(result), format);
}

function publishReports(
  directory: string,
  obsolete: readonly string[],
  swap: () => void,
) {
  if (!obsolete.length) return swap();
  const stage = mkdtempSync(path.join(directory, '.reports-retired-'));
  const moved: { file: string; backup: string }[] = [];
  try {
    for (const file of obsolete) {
      const backup = path.join(stage, path.basename(file));
      renameSync(file, backup);
      moved.push({ file, backup });
    }
    swap();
  } catch (error) {
    const rollbackErrors: unknown[] = [];
    for (const { file, backup } of moved) {
      try {
        renameSync(backup, file);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length)
      throw new AggregateError(
        [error, ...rollbackErrors],
        'Could not restore previous verification reports',
      );
    rmSync(stage, { recursive: true });
    throw error;
  }
  rmSync(stage, { recursive: true });
}

export async function writeVerificationReports(
  root: string,
  result: VerificationResult,
  name?: string,
): Promise<void> {
  const stage = result.plan.data.stage;
  if (
    !verificationStages.includes(stage) ||
    (name !== undefined &&
      name !== stage &&
      (name !== 'dod-smoke' || stage === 'client'))
  )
    throw new Error('Invalid verification report name');
  const workspace = workspacePaths(root);
  const projection = project(result);
  const outputs = fileFormats.map((format) => ({
    file: path.join(
      workspace.reports,
      `${name ?? stage}.${extensions[format]}`,
    ),
    applicable: projection.formats[format].applicable,
    renderContent: () => render(result, projection, format) + '\n',
  }));
  if (stage === 'contract-fuzz') {
    const native = result.schemathesis;
    outputs.push(
      {
        file: path.join(workspace.reports, 'schemathesis.json'),
        applicable: !!native,
        renderContent: () => reportJson(native!.summary, 2) + '\n',
      },
      {
        file: path.join(workspace.reports, 'schemathesis.xml'),
        applicable: !!native,
        renderContent: () => redactJUnit(native!.junit),
      },
    );
  }
  const checkPaths = () => {
    for (const { file } of outputs)
      checkWorkspacePath(workspace.root, file, 'file');
  };
  await withWorkspaceLease([workspace.root], async () => {
    checkPaths();
    const files = outputs.flatMap(({ file, applicable, renderContent }) => {
      if (!applicable) return [];
      const content = renderContent();
      return readWorkspaceFile(workspace.root, file)?.equals(
        Buffer.from(content),
      )
        ? []
        : [{ file, content }];
    });
    await withStagedOutputs({ files }, async (swap) => {
      checkPaths();
      const obsolete = outputs
        .filter(({ file, applicable }) => !applicable && entryAt(file))
        .map(({ file }) => file);
      publishReports(workspace.reports, obsolete, swap);
      return true;
    });
  });
}
