import {
  envJsonToBruV2,
  jsonToBruV2,
  jsonToCollectionBru,
} from '@usebruno/lang';
import { allowedCallerRoleRefs, type DeliveryBundle } from '@evidence/api';
import {
  HAL_MEDIA_TYPE,
  PROBLEM_MEDIA_TYPE,
  itemResponseSchemaOf,
} from '@evidence/api/delivery';
import { readResponsePath } from '@evidence/fulfillment';
import { digestBytes } from '@evidence/schema';
import type {
  AcceptanceTier,
  SuiteFlow,
  SuiteProjection,
  SuiteStep,
} from '@evidence/acceptance-compiler';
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
  entries,
  literal,
  normalizeTag,
  ordinal,
  unsupported,
} from './literals.js';

// Bruno emits meta values verbatim; validate inline fields even when using its writer.
function inline(value: string, label: string, ref: string): string {
  if (
    !value ||
    value.trim() !== value ||
    /[\r\n\t\u2028\u2029]/.test(value) ||
    value.startsWith("'''")
  )
    unsupported(ref, `${label} must be a Bru single-line value`);
  return value;
}

const pair = (name: string, value: string) => ({ name, value, enabled: true });

export const brunoEnvironment = 'test';

export function brunoCredentialVar(step: SuiteStep) {
  return `auth_${step.actorSlot ?? 'primary'}_${digestBytes(step.actingRoleRef).slice(-16)}`;
}

export const brunoStages = {
  smoke: { folder: '00-smoke', name: 'Smoke', tag: 'tier-smoke' },
  happy: { folder: '10-happy-path', name: 'Happy path', tag: 'tier-happy' },
  rule_counterexample: {
    folder: '20-rule-counterexamples',
    name: 'Rule counterexamples',
    tag: 'tier-rule-counterexample',
  },
  derived_negative: {
    folder: '30-derived-neg',
    name: 'Derived negative',
    tag: 'tier-neg-derived',
  },
} satisfies Record<
  AcceptanceTier,
  { folder: string; name: string; tag: string }
>;

function renderBrunoTags(flow: SuiteFlow) {
  const tags = new Set([
    brunoStages[flow.tier].tag,
    flow.steps.some(({ asyncPoll }) => asyncPoll !== undefined)
      ? 'async'
      : 'sync',
  ]);
  if (flow.tier === 'happy') tags.add(flow.storyKind.replace('_', '-'));
  if (flow.derivation) tags.add(`rule-${flow.derivation.rule.split('.')[0]}`);
  const omitted: string[] = [];
  for (const tag of flow.tags ?? []) {
    const normalized = normalizeTag(tag);
    if (normalized) tags.add(normalized);
    else
      omitted.push(
        `Business tag: ${JSON.stringify(tag).replace(/[\u2028\u2029]/g, (char) => (char === '\u2028' ? '\\u2028' : '\\u2029'))}`,
      );
  }
  return { tags: [...tags], omitted };
}

export function brunoRequestPath(
  folder: string,
  stepIndex: number,
  ref: string,
): string {
  const slug = ref
    .slice(ref.lastIndexOf('#') + 1)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 64);
  return `${folder}/${ordinal(stepIndex)}-${slug || 'request'}.bru`;
}

/** Folder numbering is local to each tier and follows the projection order. */
export function brunoFlowFolders(flows: readonly SuiteFlow[]) {
  const counts = new Map<AcceptanceTier, number>();
  return flows.map(({ tier, id }) => {
    const index = counts.get(tier) ?? 0;
    counts.set(tier, index + 1);
    const name =
      tier === 'derived_negative'
        ? encodeURIComponent(id)
        : `flow-${ordinal(index)}`;
    return { folder: `${brunoStages[tier].folder}/${name}`, seq: index + 1 };
  });
}

/** Render a native Bruno collection; no Node runner or legacy format involved. */
export function renderBruno(
  projection: SuiteProjection,
  options: {
    readonly delivery?: Pick<DeliveryBundle, 'routes' | 'openapi'>;
    readonly asOf?: string;
    readonly timeoutMs?: number;
    readonly cacheByPath?: ReadonlyMap<
      string,
      SuiteStep['route']['cacheContract']
    >;
  } = {},
): Record<string, string> {
  const { auth, acceptance } = projection.execution;
  const { clockHeader } = acceptance;
  const host = new URL(acceptance.targetHost).origin;
  const credentials = new Set<string>();
  const mediaType = HAL_MEDIA_TYPE;
  const override =
    options.asOf === undefined
      ? undefined
      : inline(options.asOf, 'clock override', projection.modelId);
  const clocks = new Map<string, string>();
  const files: Record<string, string> = {
    'bruno.json': `${JSON.stringify({ version: '1', name: `${projection.modelId} acceptance`, type: 'collection' }, null, 2)}\n`,
    'collection.bru': jsonToCollectionBru({
      docs: 'Generated from domain stories. Do not edit. Test environment only.',
    }),
  };
  projection.stages.forEach(({ tier }, index) => {
    const { folder, name } = brunoStages[tier];
    files[`${folder}/folder.bru`] = jsonToCollectionBru({
      meta: { name, seq: index + 1 },
    });
  });
  const collections = new Map(
    options.delivery?.routes
      .filter((route) => route.responseShape === 'collection')
      .map((route) => [route.path, route]),
  );
  const folders = brunoFlowFolders(projection.flows);
  projection.flows.forEach((flow, flowIndex) => {
    const { folder, seq } = folders[flowIndex]!;
    const { tags, omitted } = renderBrunoTags(flow);
    assertLiteralData(flow.id, '{{', flow.id);
    files[`${folder}/folder.bru`] = jsonToCollectionBru({
      meta: { name: inline(flow.id, 'flow name', flow.id), seq, tags },
      ...(omitted.length && { docs: omitted.join('\n') }),
    });
    // Bru runtime variables are collection-wide; every flow owns a unique namespace.
    const versions = new Map<string, string>();
    const variables = new Map<string, string>();
    const evidenceIds = new Map<string, string>();
    const seedValues = new Map<string, unknown>(
      flow.domainSeeds.flatMap(({ values, captures }) =>
        entries(captures).map(
          ([name, path]) => [name, readResponsePath(values, path)] as const,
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
    const checkedCollections = new Set<string>();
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
      if (clockHeader && !clock) {
        clock = clocks.size === 0 ? 'asOf' : `asOf_${clocks.size + 1}`;
        inline(step.asOf, 'clock', step.ref);
        clocks.set(step.asOf, clock);
      }
      const { navigation } = step;
      const route =
        navigation.kind === 'entry'
          ? inline(navigation.path, 'route path', step.ref).replace(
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
          navigation.kind === 'follow-location' ? 'Location' : navigation.rel;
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
          `if (typeof href !== "string" || !href) throw new Error(${JSON.stringify(`Missing ${rel} target`)});`,
          'if (templated) {',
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
        return pair(variable, responseExpression(path, step.ref));
      });
      // Bruno's declarative variable evaluator lacks res.getHeader. Read the
      // wire value in the response script so If-Match retains the quotes.
      const after: string[] = [];
      if (flow.steps[stepIndex + 1]?.conditionalGet)
        after.push('bru.setVar("conditional_etag", res.getHeader("etag"));');
      if (
        (step.stepKind === 'domain_write' ||
          step.stepKind === 'aggregate_read') &&
        step.status < 300
      ) {
        const version = `etag_${flowIndex + 1}_${stepIndex + 1}`;
        versions.set(step.ref, version);
        after.push(`bru.setVar("${version}", res.getHeader("etag"));`);
      }
      const match = step.staleIfMatch
        ? '"stale"'
        : step.ifMatchFrom
          ? `{{${versions.get(step.ifMatchFrom) ?? unsupported(step.ref, 'missing upstream ETag')}}}`
          : undefined;
      const linkCaptures = outgoing.get(step.ref);
      if (linkCaptures) {
        captures.push(pair(addressOf.get(step.ref)!, 'req.getUrl()'));
        for (const { navigation, variable } of linkCaptures.values())
          captures.push(pair(variable, addressExpression(navigation)));
      }
      const assertionIds = new Map(evidenceIds);
      if (step.generatedId !== undefined) {
        const variable = `identity_${flowIndex + 1}_${stepIndex + 1}`;
        captures.push(pair(variable, 'res.body?.id'));
        evidenceIds.set(
          step.generatedId,
          `bru.getVar(${JSON.stringify(variable)})`,
        );
        assertionIds.set(step.generatedId, 'res.body?.id');
      }
      const isGet = step.route.method === 'GET';
      const hasBody = !isGet && step.route.method !== 'DELETE';
      const identityHeaders = [];
      if (
        !step.omitAuth &&
        step.route.requiresAuth !== false &&
        auth.scheme !== 'none'
      ) {
        const role = inline(step.actingRoleRef, 'acting role', step.ref);
        const variable = brunoCredentialVar(step);
        const credential =
          auth.scheme === 'header' &&
          acceptance.ownership.mode === 'off' &&
          !step.actorSlot
            ? 'primary'
            : `{{${variable}}}`;
        if (credential !== 'primary') credentials.add(variable);
        if (auth.scheme === 'header')
          identityHeaders.push(
            pair(auth.roleHeader, role),
            pair(auth.actorHeader, credential),
          );
        else
          identityHeaders.push(
            auth.scheme === 'bearer'
              ? pair('Authorization', `Bearer ${credential}`)
              : pair(auth.apiKeyHeader, credential),
          );
      }
      // Reuse the resolved POST address, including nested path parameters. Append
      // reads after the authored steps so their slice prefixes stay unchanged.
      const collection = collections.get(step.route.path);
      if (
        options.delivery &&
        collection?.collectionRel &&
        flow.origin === 'authored' &&
        step.route.method === 'POST' &&
        step.status < 300 &&
        !checkedCollections.has(collection.path) &&
        (!allowedCallerRoleRefs(collection).length ||
          allowedCallerRoleRefs(collection).includes(step.actingRoleRef))
      ) {
        const index = flow.steps.length + checkedCollections.size;
        checkedCollections.add(collection.path);
        const variable = `collection_${flowIndex + 1}_${stepIndex + 1}`;
        captures.push(pair(variable, 'req.getUrl()'));
        const schema = itemResponseSchemaOf(
          options.delivery.openapi,
          collection.entityKey,
          'summary',
        );
        const encoded = JSON.stringify(JSON.stringify(schema)).replaceAll(
          '{',
          '\\u007b',
        );
        const name = collection.operationId;
        files[brunoRequestPath(folder, index, name)] = jsonToBruV2({
          meta: { name, type: 'http', seq: index + 1 },
          http: {
            method: 'get',
            url: `{{${variable}}}`,
            body: 'none',
            auth: 'none',
          },
          headers: [
            pair('Accept', mediaType),
            ...identityHeaders,
            ...(clockHeader && clock
              ? [pair(clockHeader, `{{${clock}}}`)]
              : []),
          ],
          assertions: [{ name: 'res.status', value: 'eq 200', enabled: true }],
          tests: [
            'test("HAL collection summaries match the published schema", function () {',
            `  const items = res.body?._embedded?.[${JSON.stringify(collection.collectionRel)}];`,
            '  expect(items).to.be.an("array").and.not.empty;',
            `  const schema = JSON.parse(${encoded});`,
            '  for (const item of items) expect(item).to.have.jsonSchema(schema, { strict: false });',
            '});',
          ].join('\n'),
          settings: {
            followRedirects: false,
            timeout: options.timeoutMs ?? acceptance.timeoutMs,
          },
        });
      }
      if (navigation.kind !== 'entry')
        script.push(
          'const originOf = value => /^https?:\\/\\/[^/\\s?#]+/i.exec(value)?.[0].toLowerCase();',
          'if (originOf(req.getUrl()) !== originOf(bru.getEnvVar("host"))) throw new Error("Unconfigured HTTP origin in navigation");',
        );
      files[brunoRequestPath(folder, stepIndex, step.ref)] = jsonToBruV2({
        meta: {
          name: inline(
            step.instanceLabel
              ? `${step.instanceLabel} · ${step.ref}`
              : step.ref,
            'step name',
            step.ref,
          ),
          type: 'http',
          seq: stepIndex + 1,
        },
        http: {
          method: step.route.method.toLowerCase(),
          url: `{{host}}${route}`,
          body: hasBody ? 'json' : 'none',
          auth: 'none',
        },
        headers: [
          pair('Accept', `${mediaType}, ${PROBLEM_MEDIA_TYPE}`),
          pair('Content-Type', 'application/json'),
          ...(match ? [pair('If-Match', match)] : []),
          ...(step.conditionalGet
            ? [pair('If-None-Match', '{{conditional_etag}}')]
            : []),
          ...(step.route.idempotencyHeader
            ? [pair(step.route.idempotencyHeader.name, '{{$randomUUID}}')]
            : []),
          ...identityHeaders,
          ...(clockHeader && clock ? [pair(clockHeader, `{{${clock}}}`)] : []),
        ],
        ...(hasBody && { body: { json: literal(step.inputs, step.ref, 2) } }),
        ...((script.length || after.length) && {
          script: {
            ...(script.length && { req: script.join('\n') }),
            ...(after.length && { res: after.join('\n') }),
          },
        }),
        ...(captures.length && { vars: { res: captures } }),
        ...checks(
          step,
          mediaType,
          assertionIds,
          options.cacheByPath?.get(step.route.path),
          projection.execution.curieHrefTemplate,
        ),
        settings: {
          followRedirects: false,
          timeout: options.timeoutMs ?? acceptance.timeoutMs,
        },
      });
    });
  });
  files[`environments/${brunoEnvironment}.bru`] = envJsonToBruV2({
    variables: [
      pair('host', host),
      ...[...credentials]
        .sort()
        .map((name) => ({ ...pair(name, ''), secret: true })),
      ...[...clocks].map(([asOf, name]) => pair(name, override ?? asOf)),
    ],
  });
  return files;
}
