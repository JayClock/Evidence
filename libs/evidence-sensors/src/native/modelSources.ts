import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  analyzeTraceability,
  buildFmCheckReport,
  digestOf,
  type FmCheckReport,
  type TraceabilityDocument,
} from '@evidence-poc/evidence-model-core';
import { readStableModelRoot } from '@evidence-poc/evidence-model-io';

/**
 * Reads a model root once for every sensor.
 *
 * The document and its digest come from the same model files, including stories.
 */
export interface ModelSources {
  model: DomainModelDocument;
  /** Problems found while reading the sources, as `path: message`. */
  sourceIssues: readonly string[];
  /** `sha256:...` of the managed source bytes or the in-memory document. */
  digest: string;
  /** Re-reads the digest so a source changing mid-check invalidates the result. */
  rereadDigest: () => Promise<string>;
}

/** Reads a model directory. */
export const loadModelSources = async (
  modelRoot: string,
): Promise<ModelSources> => {
  const loaded = await readStableModelRoot(modelRoot);
  return {
    model: loaded.document,
    sourceIssues: loaded.issues.map(
      (issue) => `${issue.path}: ${issue.message}`,
    ),
    digest: loaded.digest,
    rereadDigest: loaded.rereadDigest,
  };
};

export const modelSourcesFromDocument = (
  model: DomainModelDocument,
): ModelSources => {
  const digest = digestOf(model);
  return {
    model,
    sourceIssues: [],
    digest,
    rereadDigest: async () => digest,
  };
};

export interface NativeFmCheckOptions {
  scopeRefs?: readonly string[];
  /** Skip the second read; only the desktop's debounced run does that. */
  detectInputChange?: boolean;
}

export interface NativeFmCheckOutcome {
  report: FmCheckReport;
  traceability: TraceabilityDocument;
}

/**
 * Runs the consistency check and, when asked, the scope completeness check.
 *
 * The traceability document is returned beside the report because the key data
 * audit reads the same lineage: computing it twice would let the two disagree.
 */
export const runNativeFmCheck = async (
  sources: ModelSources,
  options: NativeFmCheckOptions = {},
): Promise<NativeFmCheckOutcome> => {
  const traceability = analyzeTraceability(sources.model).document;
  const currentDigest =
    options.detectInputChange === false
      ? undefined
      : await sources.rereadDigest();
  const outcome = buildFmCheckReport({
    model: sources.model,
    sourceIssues: sources.sourceIssues,
    modelDigest: sources.digest,
    ...(currentDigest === undefined
      ? {}
      : { currentDigest: () => currentDigest }),
    ...(options.scopeRefs === undefined
      ? {}
      : { scopeRefs: options.scopeRefs }),
  });

  return {
    report: outcome.report,
    traceability,
  };
};
