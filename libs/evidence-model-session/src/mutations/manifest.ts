import { z } from 'zod';
import type { DomainModelDocument } from '@evidence/schema';
import { nonEmptyText } from '../operators/inputSchemas.js';
import { fail, requireContext } from './guards.js';
import { EntityRefSchema, entityIdOf } from './resolveRef.js';

export const UpdateModelManifestInputSchema = z.strictObject({
  name: nonEmptyText.optional(),
  description: nonEmptyText.nullish(),
  entryContextRefs: z.array(EntityRefSchema).optional(),
  readme: z.string().nullish(),
});

export function updateModelManifest(
  draft: DomainModelDocument,
  {
    name,
    description,
    entryContextRefs,
    readme,
  }: z.output<typeof UpdateModelManifestInputSchema>,
) {
  if (entryContextRefs !== undefined) {
    const ids = entryContextRefs.map((ref) => entityIdOf(draft, ref));
    if (new Set(ids).size !== ids.length)
      fail('manifest.entryContextRefs.duplicate', '入口上下文不能重复。');
    for (const id of ids) requireContext(draft, id);
    draft.manifest.entryContextRefs = ids;
  }
  if (name !== undefined) draft.manifest.name = name;
  if (description === null) delete draft.manifest.description;
  else if (description !== undefined) draft.manifest.description = description;
  if (readme === null) delete draft.readme;
  else if (readme !== undefined) draft.readme = readme;
  return { createdIds: [] };
}
