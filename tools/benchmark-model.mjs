import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const library = (name) =>
  import(
    pathToFileURL(
      join(import.meta.dirname, '../libs', `evidence-${name}`, 'dist/index.js'),
    )
  );

async function measure(run, warmups, repetitions) {
  for (let i = 0; i < warmups; i++) await run();
  const samples = [];
  let result;
  for (let i = 0; i < repetitions; i++) {
    const start = performance.now();
    result = await run();
    samples.push(performance.now() - start);
  }
  const median = samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)];
  return { elapsedMs: Number(median.toFixed(3)), result };
}

const hashOf = (result) =>
  createHash('sha256')
    .update(
      JSON.stringify(result, (_, value) =>
        value instanceof Map || value instanceof Set ? [...value] : value,
      ),
    )
    .digest('hex');

if (process.argv[2] === 'topology') {
  const { stableTopologicalOrder } = await library('model-core');
  for (const width of [500, 2_500, 12_500, 25_000]) {
    const nodes = width * 2;
    const graph = new Map(
      Array.from({ length: nodes }, (_, i) => [
        i,
        new Set(i < width ? [i + width] : []),
      ]),
    );
    const { elapsedMs, result } = await measure(
      () => stableTopologicalOrder(graph, (a, b) => a - b),
      3,
      5,
    );
    if (result.length !== nodes || result.some((node, index) => node !== index))
      throw new Error('Unexpected vertex order');
    console.log(JSON.stringify({ nodes, elapsedMs }));
  }
} else if (process.argv[2] === 'domain-hierarchy') {
  const [{ aggregateTree }, { createCatalogModel }] = await Promise.all([
    library('model-core'),
    import(
      pathToFileURL(
        join(
          import.meta.dirname,
          '../libs/evidence-model-core/dist/testing/modelFixture.js',
        ),
      )
    ),
  ]);
  const fixture = createCatalogModel();
  for (const contexts of [100, 500, 2_500, 5_000]) {
    const model = {
      ...fixture,
      entities: [],
      relationships: [],
      domainStories: [],
      rules: [],
    };
    for (let i = 0; i < contexts; i++) {
      const refs = new Map(
        fixture.entities.map(({ id }, j) => [
          id,
          `c0000000-0000-4000-8000-${String(i * fixture.entities.length + j + 1).padStart(12, '0')}`,
        ]),
      );
      model.entities.push(
        ...fixture.entities.map((entity) => ({
          ...entity,
          id: refs.get(entity.id),
          key: `${entity.key}-${i}`,
          ...(entity.contextRef && { contextRef: refs.get(entity.contextRef) }),
          ...(entity.rootRefs && {
            rootRefs: entity.rootRefs.map((id) => refs.get(id)),
          }),
          ...(entity.roleRefs && {
            roleRefs: entity.roleRefs.map((id) => refs.get(id)),
          }),
        })),
      );
      model.relationships.push(
        ...fixture.relationships.map((edge) => ({
          ...edge,
          id: `${edge.id}-${i}`,
          sourceRef: refs.get(edge.sourceRef),
          targetRef: refs.get(edge.targetRef),
        })),
      );
    }
    const { elapsedMs, result } = await measure(
      () => aggregateTree(model),
      2,
      5,
    );
    if (result.size !== contexts * 2)
      throw new Error('Unexpected aggregate size');
    console.log(JSON.stringify({ contexts, elapsedMs, hash: hashOf(result) }));
  }
} else if (process.argv[2] === 'domain-negative') {
  const [
    { createCatalogModel },
    { buildDelivery },
    { projectAcceptanceTests },
  ] = await Promise.all([
    import(
      pathToFileURL(
        join(
          import.meta.dirname,
          '../libs/evidence-model-core/dist/testing/modelFixture.js',
        ),
      )
    ),
    library('api'),
    library('acceptance-compiler'),
  ]);
  for (const size of [32, 96]) {
    const model = createCatalogModel();
    model.rules = [];
    const [story] = model.domainStories;
    const [create, add, publish] = story.steps;
    story.steps = [
      ...Array.from({ length: size - 2 }, (_, index) => ({
        ...create,
        id: `new-${index}`,
      })),
      { ...add, parentStepRef: 'new-0' },
      { ...publish, targetStepRef: 'new-0' },
    ];
    const delivery = buildDelivery(model, undefined, () => false);
    const { elapsedMs, result } = await measure(
      () =>
        projectAcceptanceTests(
          model,
          delivery.routes,
          story.id,
          delivery.openapi,
          {
            delivery,
            includeDerivedNegative: true,
          },
        ),
      2,
      5,
    );
    if (result.flows.find(({ id }) => id === story.id)?.steps.length !== size)
      throw new Error('Incomplete aggregate story');
    console.log(JSON.stringify({ size, elapsedMs, hash: hashOf(result) }));
  }
} else if (['story-prefix', 'business-negative'].includes(process.argv[2])) {
  const includeDerivedNegative = process.argv[2] === 'business-negative';
  const [
    { createAcceptanceModel },
    { buildDelivery },
    { projectAcceptanceTests },
  ] = await Promise.all([
    import(
      pathToFileURL(
        join(import.meta.dirname, '../libs/evidence-api/dist/testing/index.js'),
      )
    ),
    library('api'),
    library('acceptance-compiler'),
  ]);
  const sizes = process.argv.slice(3).map(Number);
  for (const size of sizes.length ? sizes : [32, 128, 512, 1024]) {
    if (!Number.isSafeInteger(size) || size < 1)
      throw new Error(`Invalid story size: ${size}`);
    const model = createAcceptanceModel();
    const [story] = model.stories;
    const [sign] = story.steps;
    // Replace the complete story, including the old read sources tied to its steps.
    model.readStories = [];
    story.steps = Array.from({ length: size }, (_, index) => ({
      ...sign,
      id: `sign-${index + 1}`,
      sequence: index + 1,
      values: { ...sign.values, id: `agreement-${index + 1}` },
    }));
    const delivery = buildDelivery(
      model,
      undefined,
      includeDerivedNegative ? () => false : undefined,
    );
    const { elapsedMs, result } = await measure(
      () =>
        projectAcceptanceTests(
          model,
          delivery.routes,
          story.id,
          delivery.openapi,
          { delivery, includeDerivedNegative },
        ),
      1,
      5,
    );
    if (result.storyReadiness[0]?.compiledPrefixLength !== size)
      throw new Error('Incomplete benchmark story');
    console.log(JSON.stringify({ size, elapsedMs, hash: hashOf(result) }));
  }
} else {
  const exportArtifacts = process.argv[2] === 'deliverables';
  const [
    { readModelRoot, readWorkspaceConfig, resolveWorkspaceConfig },
    { strictValidateDomainModel },
    { buildFmCheckReport },
    { assertOpenApiContract, buildDelivery },
    { projectAcceptanceTests },
  ] = await Promise.all([
    library('model-io'),
    library('schema'),
    library('model-core'),
    library('api'),
    library('acceptance-compiler'),
  ]);
  const pipeline = exportArtifacts
    ? await library('delivery-pipeline')
    : undefined;
  for (const workspace of [
    'acceptance/procurement',
    'acceptance/home-renovation',
    'regression/commodity-rfp',
    'models/multi-context-procurement',
  ]) {
    const fixture = basename(workspace);
    const root = join(
      import.meta.dirname,
      '../libs/evidence-model-core/tests/fixtures',
      workspace,
    );
    const modelRoot = join(root, '.evidence/model');
    const load = () => readModelRoot(modelRoot);
    const { document: model, issues } = await load();
    if (issues.length) throw new Error(`${fixture}: ${JSON.stringify(issues)}`);
    if (!model.entities.length || !model.stories.length)
      throw new Error(`${fixture}: empty benchmark model`);
    const effectiveConfig = resolveWorkspaceConfig(readWorkspaceConfig(root));
    const delivery = buildDelivery(model, effectiveConfig.delivery);
    if (!delivery.routes.length || !Object.keys(delivery.openapi.paths).length)
      throw new Error(`${fixture}: empty delivery projection`);
    if (pipeline) {
      for (const [stage, run] of [
        [
          'complete',
          () =>
            pipeline.renderDeliverables(model, {
              openapi: true,
              tests: true,
              effectiveConfig,
            }),
        ],
        [
          'release',
          () =>
            pipeline.renderDeliverables(model, {
              openapi: true,
              tests: false,
              effectiveConfig,
            }),
        ],
        [
          'validate',
          () => {
            assertOpenApiContract(delivery.openapi);
            return delivery.openapi;
          },
        ],
      ]) {
        const { elapsedMs, result } = await measure(run, 3, 6);
        if (stage !== 'validate' && !result.releaseFiles['openapi.json'])
          throw new Error(`${fixture}: missing released OpenAPI`);
        if (stage === 'complete' && !result.files['evidence-acceptance.json'])
          throw new Error(`${fixture}: missing acceptance plan`);
        console.log(
          JSON.stringify({ fixture, stage, elapsedMs, hash: hashOf(result) }),
        );
      }
      continue;
    }
    const operations = {
      load,
      validate: () => strictValidateDomainModel(model),
      check: () => buildFmCheckReport({ model }),
      delivery: () => buildDelivery(model, effectiveConfig.delivery),
      acceptance: () =>
        projectAcceptanceTests(
          model,
          delivery.routes,
          undefined,
          delivery.openapi,
          {
            delivery,
            execution: {
              auth: effectiveConfig.delivery.auth,
              acceptance: effectiveConfig.acceptance,
            },
          },
        ),
    };
    for (const [stage, run] of Object.entries(operations)) {
      const { elapsedMs, result } = await measure(run, 4, 12);
      if (stage === 'validate' && !result.valid)
        throw new Error(`${fixture}: ${JSON.stringify(result.issues)}`);
      if (
        stage === 'acceptance' &&
        !result.flows.some(({ steps }) => steps.length)
      )
        throw new Error(`${fixture}: empty acceptance projection`);
      console.log(
        JSON.stringify({ fixture, stage, elapsedMs, hash: hashOf(result) }),
      );
    }
  }
}
