import type { FlowRenameCommit, FlowRenameRequest } from './inputSchemas.js';
import { current, produce } from 'immer';
import {
  assertValidDomainModel,
  resolveJourneyLineage,
} from '@evidence/model-core';
import {
  canonicalStepRef,
  digestCanonicalJson,
  escapeJsonPointerSegment,
  type DomainJourneyAST,
  type DomainModelDocument,
} from '@evidence/schema';
import { ModelMutationError } from '../mutations/errors.js';

const sources = {
  story: 'stories',
  journey: 'journeys',
  domain_story: 'domainStories',
  read_story: 'readStories',
} as const;

export interface FlowRenameChange {
  readonly path: string;
  readonly before: string;
  readonly after: string;
}

function revisionOf(document: DomainModelDocument, rename: FlowRenameRequest) {
  // A content-addressed preview is bound to both the exact baseline and the
  // requested target and destination; it can never confirm a different rename.
  return digestCanonicalJson({ document, rename });
}

function implicitUsers(
  document: DomainModelDocument,
  sourceId: string,
  journey?: DomainJourneyAST,
) {
  const overrides = new Map(
    journey?.prerequisiteBindings?.map(({ targetRef, providerStoryId }) => [
      canonicalStepRef(journey.rootStoryId, targetRef),
      providerStoryId,
    ]),
  );
  const dependents = new Map<string, string[]>();
  const users = new Set([sourceId]);
  function link(dependency: string, dependent: string) {
    const list = dependents.get(dependency);
    if (list) list.push(dependent);
    else dependents.set(dependency, [dependent]);
  }
  for (const story of document.stories) {
    if (story.forkedFrom) link(story.forkedFrom.storyId, story.id);
    for (const { storyId, alias } of story.prerequisites ?? []) {
      if (alias) continue; // An explicit alias owns an independent namespace.
      const provider = overrides.get(canonicalStepRef(story.id, storyId));
      if (provider && provider !== storyId) {
        // A journey can substitute another provider while retaining the
        // authored prerequisite's name as the synthetic instance prefix.
        if (storyId === sourceId) users.add(story.id);
        continue;
      }
      link(storyId, story.id);
    }
  }
  for (const id of users)
    for (const dependent of dependents.get(id) ?? []) users.add(dependent);
  return users;
}

function migrate(draft: DomainModelDocument, rename: FlowRenameRequest) {
  const { kind, id } = rename.source;
  const collection = sources[kind];
  const items = draft[collection] ?? [];
  const index = items.findIndex((item) => item.id === id);
  const source = items[index];
  if (!source)
    throw new ModelMutationError(
      'flowRename.sourceNotFound',
      `没有找到类型为 ${kind}、ID 为「${id}」的来源。请核对类型和 ID。`,
      [],
      { kind: 'flow', reference: id, path: ['rename', 'source', 'id'] },
    );
  if (source.type === 'read_story' && source.origin === 'ai_derived')
    throw new ModelMutationError(
      'flowRename.generatedSource',
      '自动生成的查阅故事由模型维护，不能直接重命名。',
    );
  const newValue = rename.mode === 'id' ? rename.newId : rename.newTitle;
  const field = rename.mode === 'id' ? 'id' : 'title';
  if (source[field] === newValue)
    throw new ModelMutationError('flowRename.unchanged', '新名称与原值相同。');

  const changes: FlowRenameChange[] = [];
  const apply: (() => void)[] = [];
  function change<K extends PropertyKey>(
    object: { [P in K]?: string },
    field: K,
    path: readonly (string | number)[],
    after: string,
  ) {
    const before = object[field];
    if (before === undefined || before === after) return;
    const pointer = [...path, String(field)]
      .map((segment) => escapeJsonPointerSegment(String(segment)))
      .join('/');
    changes.push({ path: `/${pointer}`, before, after });
    apply.push(() => {
      object[field] = after;
    });
  }
  change(source, field, [collection, index], newValue);
  if (rename.mode === 'title') {
    for (const write of apply) write();
    return changes;
  }

  const newId = rename.newId;
  const occupied = [
    draft.entities,
    draft.relationships,
    draft.rules,
    draft.stories,
    draft.journeys,
    draft.domainStories,
    draft.readStories,
    draft.assumptions,
    draft.disputes,
  ].some((records) => records?.some((item) => item.id === newId));
  if (occupied)
    throw new ModelMutationError(
      'flowRename.idTaken',
      `目标 ID「${newId}」已被模型中的对象使用。`,
    );

  const refPrefix = `${id}#`;
  function direct<K extends PropertyKey>(
    object: { [P in K]?: string },
    field: K,
    path: readonly (string | number)[],
  ) {
    if (object[field] === id) change(object, field, path, newId);
  }
  function qualified<K extends PropertyKey>(
    object: { [P in K]?: string },
    field: K,
    path: readonly (string | number)[],
  ) {
    const before = object[field];
    if (before?.startsWith(refPrefix))
      change(object, field, path, `${newId}${before.slice(id.length)}`);
  }
  function dependencyList(
    list: string[] | undefined,
    path: readonly (string | number)[],
  ) {
    for (const [i] of (list ?? []).entries()) qualified(list!, i, path);
  }

  const storyUsers = kind === 'story' ? implicitUsers(draft, id) : undefined;
  const storyById = new Map(draft.stories.map((story) => [story.id, story]));
  const journeyById = new Map(
    draft.journeys.map((journey) => [journey.id, journey]),
  );
  const journeyUsers = new Map<string, Set<string>>();
  function usersIn(journey: DomainJourneyAST) {
    let users = journeyUsers.get(journey.id);
    if (!users) {
      users = implicitUsers(draft, id, journey);
      journeyUsers.set(journey.id, users);
    }
    return users;
  }
  if (storyUsers) {
    for (const [i, story] of draft.stories.entries()) {
      for (const [j, prerequisite] of (story.prerequisites ?? []).entries())
        direct(prerequisite, 'storyId', ['stories', i, 'prerequisites', j]);
      if (story.forkedFrom)
        direct(story.forkedFrom, 'storyId', ['stories', i, 'forkedFrom']);
      for (const [j, tag] of (story.tags ?? []).entries())
        if (tag === `variation:${id}`)
          change(story.tags!, j, ['stories', i, 'tags'], `variation:${newId}`);
      if (!storyUsers.has(story.id)) continue;
      for (const [j, step] of story.steps.entries()) {
        const path = ['stories', i, 'steps', j];
        dependencyList(step.basedOn, [...path, 'basedOn']);
        for (const [key, parameter] of Object.entries(
          step.pathParameters ?? {},
        ))
          qualified(parameter, 'stepRef', [...path, 'pathParameters', key]);
      }
      for (const [j, fixture] of (story.fixtures ?? []).entries()) {
        const path = ['stories', i, 'fixtures', j];
        dependencyList(fixture.dependsOn, [...path, 'dependsOn']);
        for (const [key, parameter] of Object.entries(
          fixture.pathParameters ?? {},
        ))
          qualified(parameter, 'stepRef', [...path, 'pathParameters', key]);
      }
    }
    for (const [i, { targetRefs }] of (draft.assumptions ?? []).entries())
      for (const [j, target] of targetRefs.entries())
        direct(target, 'storyId', ['assumptions', i, 'targetRefs', j]);
    for (const [i, dispute] of (draft.disputes ?? []).entries()) {
      if (dispute.fieldTarget)
        direct(dispute.fieldTarget.targetStepRef, 'storyId', [
          'disputes',
          i,
          'fieldTarget',
          'targetStepRef',
        ]);
      for (const [j, { stepRef }] of dispute.evidenceChain.entries())
        direct(stepRef, 'storyId', [
          'disputes',
          i,
          'evidenceChain',
          j,
          'stepRef',
        ]);
    }
  }

  for (const [i, journey] of draft.journeys.entries()) {
    const path = ['journeys', i];
    if (kind === 'domain_story') {
      for (const [j] of (journey.prerequisites ?? []).entries())
        direct(journey.prerequisites!, j, [...path, 'prerequisites']);
    }
    if (!storyUsers) continue;
    direct(journey, 'rootStoryId', path);
    for (const [j, binding] of (journey.prerequisiteBindings ?? []).entries()) {
      const bindingPath = [...path, 'prerequisiteBindings', j];
      direct(binding, 'providerStoryId', bindingPath);
      // The prefix names the owning story; the key names its prerequisite
      // (an implicitly named edge changes, an explicit alias does not).
      const separator = binding.targetRef.indexOf('#');
      const owner =
        separator < 0
          ? journey.rootStoryId
          : binding.targetRef.slice(0, separator);
      const key = binding.targetRef.slice(separator + 1);
      const nextKey =
        key === id &&
        storyById
          .get(owner)
          ?.prerequisites?.some((edge) => !edge.alias && edge.storyId === id)
          ? newId
          : key;
      const targetRef =
        separator < 0 ? nextKey : `${owner === id ? newId : owner}#${nextKey}`;
      change(binding, 'targetRef', bindingPath, targetRef);
    }
    for (const [j, binding] of (journey.roleBindings ?? []).entries()) {
      const bindingPath = [...path, 'roleBindings', j];
      const slotOwner = binding.slotStepRef.includes('#')
        ? binding.slotStepRef.split('#', 1)[0]!
        : journey.rootStoryId;
      direct(binding, 'providerStoryId', bindingPath);
      qualified(binding, 'slotStepRef', bindingPath);
      for (const [key, ref] of Object.entries(binding.inputBindings ?? {}))
        if (ref.startsWith(refPrefix) && usersIn(journey).has(slotOwner))
          qualified(binding.inputBindings, key, [
            ...bindingPath,
            'inputBindings',
          ]);
    }
  }

  if (kind !== 'read_story')
    for (const [i, story] of draft.readStories.entries()) {
      let implicit = false;
      for (const [j, prerequisite] of (story.prerequisites ?? []).entries()) {
        if (prerequisite.storyId === id && !prerequisite.alias) implicit = true;
        direct(prerequisite, 'storyId', ['readStories', i, 'prerequisites', j]);
      }
      if (implicit)
        for (const [j, step] of story.steps.entries())
          qualified(step, 'sourceStepRef', ['readStories', i, 'steps', j]);
    }

  for (const [i, rule] of draft.rules.entries()) {
    for (const [j, example] of (rule.counterexamples ?? []).entries()) {
      const path = ['rules', i, 'counterexamples', j];
      if (kind !== 'read_story') direct(example, 'storyId', path);
      if (!example.basedOn?.some((ref) => ref.startsWith(refPrefix))) continue;
      if (kind === 'domain_story' && example.storyId === id) {
        dependencyList(example.basedOn, [...path, 'basedOn']);
      } else if (storyUsers) {
        const journey = journeyById.get(example.storyId);
        const owner =
          journey && journey.status !== 'NEEDS_REBIND'
            ? resolveJourneyLineage(draft, journey.id).steps.find(
                ({ step }) => step.id === example.atStepId,
              )?.storyId
            : (journey?.rootStoryId ?? example.storyId);
        if (owner && (journey ? usersIn(journey) : storyUsers).has(owner))
          dependencyList(example.basedOn, [...path, 'basedOn']);
      }
    }
  }
  for (const write of apply) write();
  return changes;
}

export function previewFlowRename(
  document: DomainModelDocument,
  rename: FlowRenameRequest,
) {
  let changes!: FlowRenameChange[];
  const migrated = produce(document, (draft) => {
    changes = migrate(draft, rename);
  });
  assertValidDomainModel(migrated);
  return {
    rename,
    previewRevision: revisionOf(document, rename),
    changes,
    ...(rename.mode === 'id' && {
      externalReferenceWarning:
        '只迁移此模型内的引用。外部链接、脚本、集成和历史产物若仍使用旧 ID，必须自行更新。',
    }),
  };
}

export function renameFlow(
  draft: DomainModelDocument,
  { rename, previewRevision }: FlowRenameCommit,
) {
  // Check against the host's draft, not any client-supplied model or patches.
  if (revisionOf(current(draft), rename) !== previewRevision)
    throw new ModelMutationError(
      'flowRename.stalePreview',
      '模型或重命名目标已变化。请重新预览影响并确认。',
    );
  return { createdIds: [], renameChanges: migrate(draft, rename) };
}
