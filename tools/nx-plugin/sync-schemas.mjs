import { build } from 'esbuild';

const contracts = {
  'libs/evidence-schema': 'src/schemaArtifacts.ts',
  'libs/evidence-api': 'src/schemas/schemaArtifacts.ts',
  'libs/evidence-model-core': 'src/schemaArtifacts.ts',
  'libs/evidence-acceptance-compiler': 'src/schemaArtifacts.ts',
  'libs/evidence-acceptance': 'src/schemaArtifacts.ts',
};

export default async function syncSchemas(tree) {
  for (const [project, entry] of Object.entries(contracts)) {
    // Evaluate the current contracts without a build or writes to dist. Nx
    // can therefore check schemas in a fresh checkout, even with stale JS.
    const {
      outputFiles: [bundle],
    } = await build({
      absWorkingDir: tree.root,
      entryPoints: [`${project}/${entry}`],
      conditions: ['@evidence/source'],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'node',
      target: 'node22',
    });
    const { generateSchemaArtifacts } = await import(
      `data:text/javascript;base64,${Buffer.from(bundle.contents).toString('base64')}`
    );
    const schemas = generateSchemaArtifacts();
    const dir = `${project}/schemas`;
    for (const [file, content] of Object.entries(schemas)) {
      tree.write(`${dir}/${file}`, content);
    }
    for (const file of tree.children(dir)) {
      if (file.endsWith('.schema.json') && !Object.hasOwn(schemas, file)) {
        tree.delete(`${dir}/${file}`);
      }
    }
  }
  return {
    outOfSyncMessage:
      'Derived JSON schemas do not match their TypeScript contracts.',
  };
}
