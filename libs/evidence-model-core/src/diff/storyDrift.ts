import {
  canonicalStepRef,
  storyLineageFixtures,
  strictValidateDomainModel,
  type AttributeAST,
  type DomainModelDocument,
  type DomainStoryAST,
} from '@evidence-poc/evidence-schema';
import { derivationDiagnostics } from './storyRuleDrift.js';
import { buildRouteAddresses } from '../delivery/routeAddressing.js';
import { storyIssueLocation } from '../validation/storyIssueLocation.js';
import { diffDomainModels, type ModelDiff } from './modelDiff.js';

export type StoryDriftReason =
  | 'missing_required_field'
  | 'dangling_work_object'
  | 'missing_anchor_parameter'
  | 'rule_or_schema_invalid';

export interface StoryDriftItem {
  readonly storyId: string;
  readonly storyTitle: string;
  readonly stepId?: string;
  readonly reason: StoryDriftReason;
  readonly summary: string;
}

type Report = (
  story: DomainStoryAST,
  stepId: string | undefined,
  reason: StoryDriftReason,
  summary: string,
) => void;

function storyDiagnostics(model: DomainModelDocument) {
  return strictValidateDomainModel(model).issues.flatMap((issue) => {
    const location = storyIssueLocation(model, issue.path);
    if (!location) return [];
    const { story, stepId, fixtureId, field } = location;
    const key = JSON.stringify([
      story.id,
      stepId,
      fixtureId,
      field,
      issue.code,
      issue.message,
    ]);
    const reason: StoryDriftReason =
      field === 'workObjectRef'
        ? 'dangling_work_object'
        : field.startsWith('pathParameters.')
          ? 'missing_anchor_parameter'
          : 'rule_or_schema_invalid';
    const subject = fixtureId ? `建档前提 ${fixtureId} 的` : '';
    const detail =
      reason === 'dangling_work_object'
        ? '工作对象引用无效'
        : reason === 'missing_anchor_parameter'
          ? `路径参数 ${field} 缺少有效来源`
          : `字段 ${field || 'story'} 未通过校验`;
    return [
      {
        key,
        story,
        stepId,
        reason,
        summary: `${subject}${detail}（${issue.message}）`,
      },
    ];
  });
}

const requiredInput = (field?: AttributeAST) =>
  field?.required === true && !field.derivedByRuleRef && !field.timeRole;

function scanRemovedReferences(
  model: DomainModelDocument,
  diff: ModelDiff,
  report: Report,
) {
  const removedReferences = new Map<string, Set<string>>();
  for (const { base, target } of diff.relationships) {
    if (
      base?.kind !== 'references' ||
      (target?.kind === 'references' &&
        base.sourceRef === target.sourceRef &&
        base.targetRef === target.targetRef)
    )
      continue;
    if (
      model.relationships.some(
        (edge) =>
          edge.kind === 'references' &&
          edge.sourceRef === base.sourceRef &&
          edge.targetRef === base.targetRef,
      )
    )
      continue;
    const targets = removedReferences.get(base.sourceRef) ?? new Set();
    targets.add(base.targetRef);
    removedReferences.set(base.sourceRef, targets);
  }
  if (!removedReferences.size) return;
  const facts = new Map(
    model.stories.flatMap((story) =>
      [...story.steps, ...(story.fixtures ?? [])].map(
        (fact) =>
          [canonicalStepRef(story.id, fact.id), fact.workObjectRef] as const,
      ),
    ),
  );
  for (const story of model.stories) {
    for (const step of story.steps) {
      const removed = removedReferences.get(step.workObjectRef);
      if (!removed) continue;
      const sources = new Set([
        ...(step.basedOn ?? []),
        ...Object.values(step.pathParameters ?? {}).map(
          ({ stepRef }) => stepRef,
        ),
      ]);
      for (const ref of sources) {
        const source = facts.get(canonicalStepRef(story.id, ref));
        if (source && removed.has(source))
          report(
            story,
            step.id,
            'rule_or_schema_invalid',
            `通向前置事实 ${ref} 的模型引用已删除，请核对步骤依赖与旁白。`,
          );
      }
    }
  }
}

function scanRequiredFields(
  model: DomainModelDocument,
  diff: ModelDiff,
  report: Report,
) {
  const required = new Map(
    diff.entities.map((entity) => [
      entity.id,
      entity.attributeDiffs
        ?.filter(
          (field) => requiredInput(field.target) && !requiredInput(field.base),
        )
        .map((field) => field.name) ?? [],
    ]),
  );
  for (const story of model.stories) {
    for (const step of story.steps) {
      // GETs have no caller body. A rejected request may intentionally omit a field.
      if (step.expectedStatus !== 200 && (step.expectedStatus ?? 201) < 400) {
        for (const name of required.get(step.workObjectRef) ?? [])
          if (!Object.hasOwn(step.values, name))
            report(
              story,
              step.id,
              'missing_required_field',
              `缺少必填输入 values.${name}。`,
            );
      }
    }
  }
}

function scanChangedAnchors(
  model: DomainModelDocument,
  diff: ModelDiff,
  report: Report,
) {
  const anchors = new Map(
    diff.entities.flatMap(({ id, base, target }) =>
      target?.category === 'evidence' &&
      target.anchorRef &&
      (base?.category !== 'evidence' || base.anchorRef !== target.anchorRef)
        ? [[id, target.anchorRef] as const]
        : [],
    ),
  );
  if (!anchors.size) return;
  const entrances = new Map(
    buildRouteAddresses(model)
      .filter(
        (route) =>
          anchors.has(route.entityRef) &&
          (route.purpose === 'open' || route.purpose === 'propose'),
      )
      .map((route) => [route.entityRef, route]),
  );
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  for (const story of model.stories) {
    let fixtures: Map<string, string> | undefined;
    for (const step of story.steps) {
      const anchor = anchors.get(step.workObjectRef);
      if (!anchor) continue;
      const route = entrances.get(step.workObjectRef);
      if (!route) {
        report(
          story,
          step.id,
          'missing_anchor_parameter',
          `无法解析锚点 ${anchor} 的入口路径，请核对 anchorRef 和建档前提。`,
        );
        continue;
      }
      if (!fixtures) {
        try {
          fixtures = new Map(
            storyLineageFixtures(stories, story.id).map(
              ({ storyId, fixture }) => [
                canonicalStepRef(storyId, fixture.id),
                fixture.workObjectRef,
              ],
            ),
          );
        } catch {
          // The validator reports the broken fork. Its inherited fixtures are unknown.
          continue;
        }
      }
      for (const [name, ref] of Object.entries(route.parameterEntityRefs)) {
        if (!route.path.includes(`{${name}}`)) continue;
        const capture = step.pathParameters?.[name];
        if (
          !capture ||
          fixtures.get(canonicalStepRef(story.id, capture.stepRef)) !== ref
        )
          report(
            story,
            step.id,
            'missing_anchor_parameter',
            `路径参数 ${name} 需要引用 ${ref} 的建档 fixture 返回的 ID。`,
          );
      }
    }
  }
}

/** Report new diagnostics by authored identity, even when stories or steps moved in the arrays. */
export function detectStoryDrift(
  before: DomainModelDocument,
  after: DomainModelDocument,
  diff?: ModelDiff,
): readonly StoryDriftItem[] {
  if (!after.stories.length) return [];
  const groups = new Map<
    string,
    { item: StoryDriftItem; summaries: Set<string> }
  >();
  const report: Report = (story, stepId, reason, summary) => {
    const key = JSON.stringify([story.id, stepId, reason]);
    const group = groups.get(key);
    if (group) group.summaries.add(summary);
    else
      groups.set(key, {
        item: {
          storyId: story.id,
          storyTitle: story.title,
          ...(stepId && { stepId }),
          reason,
          summary,
        },
        summaries: new Set([summary]),
      });
  };
  const changes = diff ?? diffDomainModels(before, after);
  const checkRules = changes.rules.some(
    (rule) =>
      (rule.base?.kind === 'derivation' ||
        rule.target?.kind === 'derivation') &&
      (rule.changeType === 'added' ||
        rule.changeType === 'removed' ||
        rule.fields?.some((field) =>
          ['target', 'expression', 'bindings', 'resultType', 'kind'].includes(
            field,
          ),
        )),
  );
  const diagnostics = (model: DomainModelDocument) => [
    ...storyDiagnostics(model),
    ...(checkRules ? derivationDiagnostics(model) : []),
  ];
  const historical = new Set(diagnostics(before).map((issue) => issue.key));
  for (const issue of diagnostics(after)) {
    if (!historical.has(issue.key))
      report(issue.story, issue.stepId, issue.reason, issue.summary);
  }
  scanRequiredFields(after, changes, report);
  scanChangedAnchors(after, changes, report);
  scanRemovedReferences(after, changes, report);
  return [...groups.values()]
    .map(({ item, summaries }) => ({
      ...item,
      summary: [...summaries].sort().join(' '),
    }))
    .sort(
      (a, b) =>
        a.storyId.localeCompare(b.storyId) ||
        (a.stepId ?? '').localeCompare(b.stepId ?? '') ||
        a.reason.localeCompare(b.reason),
    );
}
