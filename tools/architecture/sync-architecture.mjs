import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { LikeC4 } from 'likec4';
import {
  ARCHITECTURE_DIR,
  collectExternalDependencies,
  computeSourceDigests,
  evaluateArchitectureDrift,
  I18N_ZH_PATH,
  likec4Version,
} from './check-c4-drift.mjs';

function textOf(value) {
  return typeof value === 'string' ? value : (value?.txt ?? value?.md ?? '');
}

async function openModel(dir) {
  const workspace = await LikeC4.fromWorkspace(dir);
  try {
    workspace.ensureSingleProject();
    const issues = [...workspace.getErrors(), ...workspace.getWarnings()];
    if (issues.length) {
      throw new Error(
        `LikeC4 validation failed:\n${JSON.stringify(issues, null, 2)}`,
      );
    }
    return { workspace, model: (await workspace.computedModel()).$data };
  } catch (error) {
    await workspace.dispose();
    throw error;
  }
}

const orderedEntries = (record) =>
  Object.entries(record).sort(([a], [b]) => (a < b ? -1 : Number(a > b)));

export async function createArchitectureSnapshot(rootDir, nxGraph) {
  const { workspace, model } = await openModel(
    path.join(rootDir, ARCHITECTURE_DIR),
  );
  await workspace.dispose();
  const i18nZh = JSON.parse(
    readFileSync(path.join(rootDir, I18N_ZH_PATH), 'utf8'),
  );
  const elements = Object.fromEntries(
    orderedEntries(model.elements).map(([id, el]) => [
      id,
      {
        id,
        kind: el.kind,
        title: el.title,
        tags: [...(el.tags ?? [])].sort(),
        metadata: el.metadata ?? {},
      },
    ]),
  );
  const relations = Object.values(model.relations)
    .map((rel) => ({
      source: rel.source.model,
      target: rel.target.model,
      kind: rel.kind ?? null,
      title: textOf(rel.title) || null,
    }))
    .sort((a, b) => {
      const left = `${a.source}|${a.target}|${a.kind}|${a.title}`;
      const right = `${b.source}|${b.target}|${b.kind}|${b.title}`;
      return left < right ? -1 : Number(left > right);
    });
  const views = Object.values(model.views);
  const notations = Object.values(model.specification.elements).map(
    (el) => el.notation,
  );
  const technologies = [
    ...Object.values(model.elements),
    ...Object.values(model.relations),
    ...Object.values(model.specification.relationships),
  ].map((item) => textOf(item.technology));
  const edgeLabels = [
    ...relations.map((rel) => rel.title),
    ...views.flatMap((view) => view.edges.map((edge) => textOf(edge.label))),
  ];
  const uniqueLabels = (values) => [...new Set(values.filter(Boolean))].sort();
  const snapshot = {
    externalDependencies: collectExternalDependencies(rootDir, nxGraph),
    project: model.project.id,
    likec4Version,
    sourceDigests: computeSourceDigests(rootDir),
    views: Object.keys(model.views).sort(),
    viewEdgeLabels: uniqueLabels(edgeLabels),
    notations: uniqueLabels(notations),
    technologies: uniqueLabels(technologies),
    elements,
    relations,
  };
  const errors = evaluateArchitectureDrift({
    nxGraph,
    snapshot,
    i18nZh,
    sourceDigests: snapshot.sourceDigests,
    externalDependencies: snapshot.externalDependencies,
  });
  if (errors.length) throw new Error(errors.join('\n'));
  return `${JSON.stringify(snapshot, null, 2)}\n`;
}

function* astNodes(node) {
  if (!node?.$type) return;
  yield node;
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    for (const item of Array.isArray(child) ? child : [child])
      yield* astNodes(item);
  }
}

function findToken(node, feature) {
  if (node.grammarSource?.$container?.feature === feature) return node;
  for (const child of node.content ?? []) {
    const token = findToken(child, feature);
    if (token) return token;
  }
}

function localized(dictionary, group, key, property) {
  const entry = dictionary[group]?.[key];
  const result = property ? entry?.[property] : entry;
  if (typeof result !== 'string' || !result.trim()) {
    throw new Error(
      `Missing zh-CN ${group} translation for "${key}"${property ? ` (${property})` : ''}.`,
    );
  }
  return result;
}

// Replace only the parser-identified text tokens. The same DSL still defines every
// relationship, style, view rule and ordered sequence step in the localized input.
function localizeDocument(document, fqnIndex, dictionary) {
  const edits = [];
  function replace(token, value) {
    if (!token)
      throw new Error(`Cannot locate a translation in ${document.uri.fsPath}`);
    edits.push({
      start: token.offset,
      end: token.end,
      value: JSON.stringify(value),
    });
  }
  for (const node of astNodes(document.parseResult.value)) {
    const owner = node.$container?.$container;
    if (node.$type === 'Element' && node.props.length) {
      replace(
        findToken(node.$cstNode, 'props'),
        localized(dictionary, 'elements', fqnIndex.getFqn(node), 'title'),
      );
    } else if (
      node.$type === 'ElementStringProperty' &&
      ['title', 'summary'].includes(node.key)
    ) {
      replace(
        node.value.$cstNode,
        localized(dictionary, 'elements', fqnIndex.getFqn(owner), node.key),
      );
    } else if (
      node.$type === 'ViewStringProperty' &&
      ['title', 'description'].includes(node.key)
    ) {
      replace(
        node.value.$cstNode,
        localized(dictionary, 'views', owner.name, node.key),
      );
    } else if (['Relation', 'Step'].includes(node.$type) && node.title) {
      replace(
        findToken(node.$cstNode, 'title'),
        localized(dictionary, 'edgeLabels', node.title),
      );
    } else if (
      node.key === 'notation' &&
      node.$type === 'SpecificationElementStringProperty'
    ) {
      replace(
        node.value.$cstNode,
        localized(dictionary, 'notations', node.value.text),
      );
    } else if (
      node.key === 'technology' &&
      [
        'ElementStringProperty',
        'RelationStringProperty',
        'SpecificationRelationshipStringProperty',
      ].includes(node.$type)
    ) {
      replace(
        node.value.$cstNode,
        localized(dictionary, 'technologies', node.value.text),
      );
    }
  }
  let source = document.textDocument.getText();
  for (const { start, end, value } of edits.sort((a, b) => b.start - a.start)) {
    source = source.slice(0, start) + value + source.slice(end);
  }
  return source;
}

export function checkLocalizedModel(en, zh, dictionary) {
  assert.equal(zh.project.id, en.project.id);
  assert.deepEqual(
    Object.keys(zh.elements).sort(),
    Object.keys(en.elements).sort(),
  );
  assert.deepEqual(Object.keys(zh.views).sort(), Object.keys(en.views).sort());
  for (const [id, element] of Object.entries(en.elements)) {
    const translated = zh.elements[id];
    assert.equal(translated.kind, element.kind);
    assert.equal(translated.title, dictionary.elements[id].title, id);
    assert.equal(
      textOf(translated.summary),
      dictionary.elements[id].summary,
      id,
    );
  }
  // LikeC4 can load DSL files in different orders for the two workspaces.
  const relationships = (model) =>
    Object.values(model.relations)
      .map(({ source, target, kind }) => JSON.stringify([source, target, kind]))
      .sort();
  assert.deepEqual(
    relationships(zh),
    relationships(en),
    'Localized model relationships differ',
  );
  for (const [id, view] of Object.entries(en.views)) {
    const translated = zh.views[id];
    assert.equal(translated.title, dictionary.views[id].title, id);
    assert.equal(
      textOf(translated.description),
      dictionary.views[id].description,
      id,
    );
    assert.equal(translated.variant, view.variant, id);
    assert.deepEqual(
      translated.nodes.map(({ id, parent }) => [id, parent]),
      view.nodes.map(({ id, parent }) => [id, parent]),
      id,
    );
    const edges = (view, localize) =>
      view.edges.map(({ source, target, dir, label }) => [
        source,
        target,
        dir,
        localize(textOf(label)),
      ]);
    assert.deepEqual(
      edges(translated, (label) => label),
      edges(view, (label) =>
        label ? localized(dictionary, 'edgeLabels', label) : label,
      ),
      id,
    );
  }
}

export async function localizeArchitecture(enDir, zhDir, dictionary) {
  const { workspace, model } = await openModel(enDir);
  try {
    const services = workspace.languageServices.services;
    for (const document of services.shared.workspace.LangiumDocuments.all) {
      const relative = path.relative(workspace.workspace, document.uri.fsPath);
      if (relative.startsWith('..') || path.isAbsolute(relative)) continue;
      writeFileSync(
        path.join(zhDir, relative),
        localizeDocument(document, services.likec4.FqnIndex, dictionary),
      );
    }
    const configPath = path.join(zhDir, 'likec4.config.json');
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    config.title = localized(dictionary, 'project', 'title');
    writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
    const { workspace: translated, model: zhModel } = await openModel(zhDir);
    try {
      checkLocalizedModel(model, zhModel, dictionary);
    } finally {
      await translated.dispose();
    }
    return { en: model.views, zh: zhModel.views };
  } finally {
    await workspace.dispose();
  }
}
