import {
  EVIDENCE_CURIE,
  HYPERMEDIA_MEDIA_TYPES,
  parseResponsePath,
} from '@evidence-poc/evidence-api/delivery';
import type {
  StepNavigation,
  SuiteProjection,
  SuiteStep,
} from '../delivery/scenarioProjector.js';
import { assertLiteralData } from './testLiterals.js';

const ordinal = (index: number) => String(index + 1).padStart(3, '0');
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const entries = <T>(record: Record<string, T>) =>
  Object.entries(record).sort(([a], [b]) => compareText(a, b));
const block = (name: string, lines: readonly string[]) =>
  `${name} {\n${lines.map((line) => `  ${line}`).join('\n')}\n}`;
const file = (...blocks: string[]) => `${blocks.join('\n\n')}\n`;
const unsupported = (ref: string, reason: string): never => {
  throw new Error(`BRUNO_UNSUPPORTED: ${ref}: ${reason}`);
};

// Inline Bru values must not be able to create another line/block or silently trim data.
function singleLine(value: string, label: string, ref: string): string {
  if (
    !value ||
    value.trim() !== value ||
    /[\r\n\t\u2028\u2029]/.test(value) ||
    value.startsWith("'''")
  )
    unsupported(ref, `${label} must be a Bru single-line value`);
  return value;
}

function literal(value: unknown, ref: string, indent?: number): string {
  return JSON.stringify(
    value,
    (_key, item: unknown) => {
      if (
        typeof item === 'number' &&
        (!Number.isFinite(item) ||
          (Number.isInteger(item) && !Number.isSafeInteger(item)))
      )
        unsupported(ref, 'unsafe numeric literal; use an exact decimal string');
      if (
        item === undefined ||
        typeof item === 'bigint' ||
        typeof item === 'function' ||
        typeof item === 'symbol'
      )
        unsupported(ref, 'expected a JSON literal');
      return item;
    },
    indent,
  );
}

export function responseSegments(
  path: string,
  ref: string,
): (string | number)[] {
  try {
    return parseResponsePath(path);
  } catch (error) {
    return unsupported(
      ref,
      error instanceof Error ? error.message : String(error),
    );
  }
}

export function responseExpression(path: string, ref: string): string {
  return (
    'res.body' +
    responseSegments(path, ref)
      .map((key) =>
        typeof key === 'string' && /^[A-Za-z_$][\w$]*$/.test(key)
          ? `?.${key}`
          : `?.[${JSON.stringify(key)}]`,
      )
      .join('')
  );
}

function checks(step: SuiteStep, mediaType: string): string[] {
  const assertions = [`res.status: eq ${step.status}`];
  const asserted = new Set<string>();
  const tests: string[] = [];
  if ([200, 201, 202].includes(step.status)) {
    tests.push(
      'test("Response media type", function () {',
      `  expect(res.getHeader("content-type")?.split(";")[0]?.trim().toLowerCase()).to.equal(${JSON.stringify(mediaType)});`,
      '});',
    );
  }
  if (step.status === 202 || step.requiresLocation) {
    tests.push(
      `test("${step.status} requires a non-empty Location header", function () {`,
      '  expect(res.getHeader("location")).to.be.a("string").and.match(/\\S/);',
      '});',
    );
  }
  for (const rel of step.requiredLinkRels) {
    tests.push(
      `test(${JSON.stringify(`HAL link ${rel}`)}, function () {`,
      `  const value = res.body?._links?.[${JSON.stringify(rel)}];`,
      rel === 'curies'
        ? `  expect(Array.isArray(value) && value.some(link => link?.name === ${JSON.stringify(EVIDENCE_CURIE.name)} && link?.href === ${JSON.stringify(EVIDENCE_CURIE.href)} && link.templated === true)).to.equal(true);`
        : '  expect((Array.isArray(value) ? value : [value]).some(link => typeof link?.href === "string" && /\\S/.test(link.href))).to.equal(true);',
      '});',
    );
  }
  for (const key of step.requiredTemplateKeys ?? []) {
    tests.push(
      `test(${JSON.stringify(`HAL-FORMS template ${key}`)}, function () {`,
      `  const template = res.body?._templates?.[${JSON.stringify(key)}];`,
      '  expect(template?.method).to.equal("POST");',
      '  expect(template?.contentType).to.equal("application/json");',
      '  expect(template?.target).to.be.a("string").and.match(/\\S/);',
      '});',
    );
  }
  for (const [path, expected] of entries(step.assertions)) {
    const expression = responseExpression(path, step.ref);
    const json = literal(expected, step.ref);
    // Bru parses assert keys up to the first colon and interpolates/trim strings on
    // the RHS. Use native Chai tests for any value that isn't unambiguous there.
    const native =
      expected === null ||
      typeof expected === 'boolean' ||
      typeof expected === 'number' ||
      (typeof expected === 'string' &&
        /^[\w./:\- ]+$/.test(expected) &&
        expected.trim() === expected);
    if (native && !expression.includes(':') && !asserted.has(expression)) {
      assertions.push(`${expression}: eq ${json}`);
      asserted.add(expression);
    } else {
      const deep = expected !== null && typeof expected === 'object';
      // JSON.parse preserves object keys such as __proto__ as data.
      tests.push(
        `test(${JSON.stringify(path)}, function () {`,
        `  expect(${expression}).to.${deep ? `deep.equal(JSON.parse(${JSON.stringify(json)}))` : `equal(${json})`};`,
        '});',
      );
    }
  }
  return [
    block('assert', assertions),
    ...(tests.length ? [block('tests', tests)] : []),
  ];
}

export const brunoFlowPath = (index: number) => `flows/flow-${ordinal(index)}`;

export function brunoRequestPath(
  flowIndex: number,
  stepIndex: number,
  ref: string,
): string {
  const slug = ref
    .slice(ref.lastIndexOf('#') + 1)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 64);
  return `${brunoFlowPath(flowIndex)}/${ordinal(stepIndex)}-${slug || 'request'}.bru`;
}

type LinkedNavigation = Exclude<StepNavigation, { kind: 'entry' }>;

function addressKey(navigation: LinkedNavigation): string {
  if (navigation.kind === 'follow-location') return 'location';
  if (navigation.kind === 'follow-template')
    return `template:${navigation.key}`;
  return `link:${JSON.stringify([navigation.rel, navigation.name])}`;
}

function addressExpression(navigation: LinkedNavigation): string {
  if (navigation.kind === 'follow-location') return 'res.getHeader("location")';
  if (navigation.kind === 'follow-template')
    return `res.body?._templates?.[${JSON.stringify(navigation.key)}]`;
  return `res.body?._links?.[${JSON.stringify(navigation.rel)}]`;
}

function readAddress(navigation: LinkedNavigation, variable: string): string[] {
  const load = `const value = bru.getVar(${JSON.stringify(variable)});`;
  if (navigation.kind === 'follow-location')
    return [load, 'const templated = false;', 'let href = value;'];
  if (navigation.kind === 'follow-template')
    return [
      load,
      'const templated = true;',
      'let href = value?.method === "POST" && value?.contentType === "application/json" ? value.target : undefined;',
    ];
  const named =
    navigation.name === undefined
      ? ''
      : ` && entry.name === ${JSON.stringify(navigation.name)}`;
  return [
    load,
    `const link = (Array.isArray(value) ? value : [value]).find(entry => typeof entry?.href === "string"${named});`,
    'const templated = link?.templated === true;',
    'let href = link?.href;',
  ];
}

/** Render a native Bruno collection; no Node runner or legacy format involved. */
export function renderBruno(
  projection: SuiteProjection,
  options: { readonly asOf?: string; readonly timeoutMs?: number } = {},
): Record<string, string> {
  const host = 'http://localhost:8080';
  const mediaType = HYPERMEDIA_MEDIA_TYPES[projection.hypermediaFormat];
  const override =
    options.asOf === undefined
      ? undefined
      : singleLine(options.asOf, 'clock override', projection.modelId);
  const clocks = new Map<string, string>();
  const files: Record<string, string> = {
    'bruno.json': `${JSON.stringify({ version: '1', name: `${projection.modelId} acceptance`, type: 'collection' }, null, 2)}\n`,
    'collection.bru': file(
      block('docs', [
        'Generated from domain stories. Do not edit. Test environment only.',
      ]),
    ),
    'flows/folder.bru': file(
      block('meta', ['name: Acceptance flows', 'seq: 1']),
    ),
  };
  projection.flows.forEach((flow, flowIndex) => {
    const folder = brunoFlowPath(flowIndex);
    const tags = [...new Set(flow.tags ?? [])].sort(compareText);
    for (const tag of tags)
      if (!/^[\p{L}\p{N}_-]+$/u.test(tag))
        unsupported(flow.id, `invalid Bru tag ${JSON.stringify(tag)}`);
    assertLiteralData(flow.id, '{{', flow.id);
    files[`${folder}/folder.bru`] = file(
      block('meta', [
        `name: ${singleLine(flow.id, 'flow name', flow.id)}`,
        `seq: ${flowIndex + 1}`,
        ...(tags.length
          ? ['tags: [', ...tags.map((tag) => `  ${tag}`), ']']
          : []),
      ]),
    );
    // Bru runtime variables are collection-wide; every flow owns a unique namespace.
    const variables = new Map<string, string>();
    const addressOf = new Map(
      flow.steps.map(({ ref }, index) => [
        ref,
        `address_${flowIndex + 1}_${index + 1}`,
      ]),
    );
    const outgoing = new Map<
      string,
      Map<string, { navigation: LinkedNavigation; variable: string }>
    >();
    for (const { navigation } of flow.steps) {
      if (navigation.kind === 'entry') continue;
      const { fromStepRef } = navigation;
      const key = addressKey(navigation);
      const links = outgoing.get(fromStepRef) ?? new Map();
      if (!links.has(key))
        links.set(key, {
          navigation,
          variable: `${addressOf.get(fromStepRef)}_${links.size + 1}`,
        });
      outgoing.set(fromStepRef, links);
    }
    flow.steps.forEach((step, stepIndex) => {
      assertLiteralData(
        [
          step.ref,
          step.route.path,
          step.actingRoleRef,
          step.asOf,
          step.inputs,
          step.assertions,
          step.captures,
        ],
        '{{',
        step.ref,
      );
      let clock = clocks.get(step.asOf);
      if (!clock) {
        clock = clocks.size === 0 ? 'asOf' : `asOf_${clocks.size + 1}`;
        singleLine(step.asOf, 'clock', step.ref);
        clocks.set(step.asOf, clock);
      }
      const { navigation } = step;
      const route =
        navigation.kind === 'entry'
          ? singleLine(navigation.path, 'route path', step.ref).replace(
              /\{([^{}]+)\}/g,
              (_match, parameter: string) => {
                const capture = step.parameters[parameter];
                const variable =
                  capture === undefined ? undefined : variables.get(capture);
                if (!variable)
                  return unsupported(
                    step.ref,
                    `missing upstream capture for '${parameter}'`,
                  );
                return `{{${variable}}}`;
              },
            )
          : '';
      const script: string[] = [];
      if (navigation.kind !== 'entry') {
        const rel =
          navigation.kind === 'follow-location'
            ? 'Location'
            : navigation.kind === 'follow-template'
              ? navigation.key
              : navigation.rel;
        const variable = outgoing
          .get(navigation.fromStepRef)
          ?.get(addressKey(navigation))?.variable;
        const base = addressOf.get(navigation.fromStepRef);
        if (!variable || !base)
          unsupported(step.ref, 'missing upstream link producer');
        const parameters = Object.fromEntries(
          entries(step.parameters).map(([name, capture]) => [
            name,
            variables.get(capture),
          ]),
        );
        script.push(
          ...readAddress(navigation, variable!),
          ...('optional' in navigation && navigation.optional
            ? [
                `if (value == null) href = bru.getEnvVar("host").replace(/\\/$/, "") + ${JSON.stringify(step.route.path)};`,
              ]
            : []),
          `if (typeof href !== "string" || !href) throw new Error(${JSON.stringify(`Missing ${rel} target`)});`,
          'optional' in navigation && navigation.optional
            ? 'if (templated || value == null) {'
            : 'if (templated) {',
          `  const parameters = ${JSON.stringify(parameters)};`,
          '  href = href.replace(/\\{([^{}]+)\\}/g, (_, name) => {',
          '    const value = bru.getVar(Object.hasOwn(parameters, name) ? parameters[name] : name);',
          '    if (value == null || value === "" || value === "." || value === "..") throw new Error(`Unbound URI variable ${name}`);',
          '    return encodeURIComponent(value);',
          '  });',
          '}',
          `const base = bru.getVar(${JSON.stringify(base)});`,
          'const [, origin, basePath = "/"] = /^(https?:\\/\\/[^/\\s?#]+)([^?#]*)/i.exec(base) ?? [];',
          'if (!origin) throw new Error("Missing upstream request URL");',
          'if (/^https?:\\/\\//i.test(href)) req.setUrl(href);',
          'else if (href.startsWith("//")) req.setUrl(origin.split(":")[0] + ":" + href);',
          'else if (href.startsWith("/")) req.setUrl(origin + href);',
          'else if (href.startsWith("?")) req.setUrl(origin + basePath + href);',
          'else if (/^[a-z][a-z0-9+.-]*:/i.test(href)) throw new Error("Expected an HTTP(S) link");',
          'else req.setUrl(origin + basePath.slice(0, basePath.lastIndexOf("/") + 1) + href);',
        );
      }
      const captures = entries(step.captures).map(([name, path], index) => {
        const variable = `capture_${flowIndex + 1}_${stepIndex + 1}_${index + 1}`;
        variables.set(name, variable);
        return `${variable}: ${responseExpression(path, step.ref)}`;
      });
      const linkCaptures = outgoing.get(step.ref);
      if (linkCaptures) {
        captures.push(`${addressOf.get(step.ref)}: req.getUrl()`);
        for (const { navigation, variable } of linkCaptures.values())
          captures.push(`${variable}: ${addressExpression(navigation)}`);
      }
      files[brunoRequestPath(flowIndex, stepIndex, step.ref)] = file(
        block('meta', [
          `name: ${singleLine(step.ref, 'step name', step.ref)}`,
          'type: http',
          `seq: ${stepIndex + 1}`,
        ]),
        block(step.route.method.toLowerCase(), [
          `url: {{host}}${route}`,
          `body: ${step.route.method === 'GET' ? 'none' : 'json'}`,
          'auth: none',
        ]),
        block('headers', [
          `Accept: ${mediaType}, application/json`,
          'Content-Type: application/json',
          `x-evidence-role: ${singleLine(step.actingRoleRef, 'acting role', step.ref)}`,
          `x-evidence-asof: {{${clock}}}`,
        ]),
        ...(step.route.method === 'GET'
          ? []
          : [
              block('body:json', literal(step.inputs, step.ref, 2).split('\n')),
            ]),
        ...(script.length ? [block('script:pre-request', script)] : []),
        ...(captures.length ? [block('vars:post-response', captures)] : []),
        ...checks(step, mediaType),
        block('settings', [
          'followRedirects: false',
          `timeout: ${options.timeoutMs ?? 5000}`,
        ]),
      );
    });
  });
  files['environments/test.bru'] = file(
    block('vars', [
      `host: ${host}`,
      ...[...clocks].map(([asOf, name]) => `${name}: ${override ?? asOf}`),
    ]),
  );
  return files;
}
