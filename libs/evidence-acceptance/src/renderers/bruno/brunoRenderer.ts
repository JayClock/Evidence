import { HYPERMEDIA_MEDIA_TYPES } from '@evidence-poc/evidence-api/delivery';
import { responseValue } from '../../pathValues.js';
import type { SuiteProjection } from '../../compiler/types.js';
import { checks } from './assertions.js';
import {
  addressExpression,
  addressKey,
  boundValueExpression,
  readAddress,
  responseExpression,
  type LinkedNavigation,
} from './expressions.js';
import {
  assertLiteralData,
  block,
  compareText,
  entries,
  file,
  literal,
  ordinal,
  singleLine,
  unsupported,
} from './literals.js';

export const brunoFlowPath = (index: number) => `flows/flow-${ordinal(index)}`;

export function brunoRequestPath(
  flowIndex: number,
  stepIndex: number,
  ref: string,
  folder = brunoFlowPath(flowIndex),
): string {
  const slug = ref
    .slice(ref.lastIndexOf('#') + 1)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 64);
  return `${folder}/${ordinal(stepIndex)}-${slug || 'request'}.bru`;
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
  let authoredIndex = 0;
  let derivedIndex = projection.flows.filter(
    ({ origin }) => origin === 'authored',
  ).length;
  if (projection.flows.some((flow) => flow.origin === 'derived'))
    files['derived/folder.bru'] = file(
      block('meta', ['name: Derived L2 flows', 'seq: 2']),
    );
  projection.flows.forEach((flow) => {
    const flowIndex =
      flow.origin === 'authored' ? authoredIndex++ : derivedIndex++;
    const folder =
      flow.origin === 'derived'
        ? `derived/${encodeURIComponent(flow.id)}`
        : brunoFlowPath(flowIndex);
    // Bruno tags use a restricted grammar; suite selection retains the namespaced tags.
    const tags = [...new Set(flow.tags ?? [])]
      .filter(
        (tag) => flow.origin !== 'derived' || !/^(origin|negative):/.test(tag),
      )
      .sort(compareText);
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
    const evidenceIds = new Map<string, string>();
    const seedValues = new Map<string, unknown>(
      flow.domainSeeds.flatMap(({ values, captures }) =>
        entries(captures).map(
          ([name, path]) => [name, responseValue(values, path)] as const,
        ),
      ),
    );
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
                if (capture !== undefined && seedValues.has(capture))
                  return encodeURIComponent(String(seedValues.get(capture)));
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
      const body = boundValueExpression(step.inputs, evidenceIds, step.ref);
      if (body !== undefined) script.push(`req.setBody(${body});`);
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
        const seededParameters = Object.fromEntries(
          entries(step.parameters)
            .filter(([, capture]) => seedValues.has(capture))
            .map(([name, capture]) => [name, seedValues.get(capture)]),
        );
        assertLiteralData(seededParameters, '{{', step.ref);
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
          ...(Object.keys(seededParameters).length
            ? [
                `  const seeds = ${literal(seededParameters, step.ref)};`,
                '    const value = Object.hasOwn(seeds, name) ? seeds[name] : bru.getVar(Object.hasOwn(parameters, name) ? parameters[name] : name);',
              ]
            : [
                '    const value = bru.getVar(Object.hasOwn(parameters, name) ? parameters[name] : name);',
              ]),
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
      const assertionIds = new Map(evidenceIds);
      if (step.generatedId !== undefined) {
        const variable = `identity_${flowIndex + 1}_${stepIndex + 1}`;
        captures.push(`${variable}: res.body?.id`);
        evidenceIds.set(
          step.generatedId,
          `bru.getVar(${JSON.stringify(variable)})`,
        );
        assertionIds.set(step.generatedId, 'res.body?.id');
      }
      files[brunoRequestPath(flowIndex, stepIndex, step.ref, folder)] = file(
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
        ...checks(step, mediaType, assertionIds),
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
