import { readFileSync } from 'node:fs';
import { businessPresets } from '../../evidence-model-core/src/archetypes/presets.ts';

export function loadHomepageCases(readYaml) {
  const presetsById = new Map(
    businessPresets.map((preset) => [preset.id, preset]),
  );
  return readYaml('cases/homepage-presets.yaml').map((test) => {
    const presetId = test.metadata.presetId;
    const preset = presetsById.get(presetId);
    if (!preset) throw new Error(`Unknown homepage preset: ${presetId}`);
    return {
      ...test,
      description: `${test.description} ${preset.label}`,
      vars: { ...test.vars, material: preset.content },
    };
  });
}

export default async function generateHomepageCases() {
  const { parse } = await import('yaml');
  return loadHomepageCases((path) =>
    parse(readFileSync(new URL(path, import.meta.url), 'utf8')),
  );
}
