import type { IngestionDraft } from '@evidence-poc/evidence-schema';

import { annotateContractClauses, domainNounOf } from './contractAnnotator.js';
import {
  draftFromBusinessText,
  type TextExtractionOptions,
} from './textExtractor.js';

export interface ContractDraftResult {
  draft: IngestionDraft;
  issues: readonly string[];
}

export const draftFromContract = (
  text: string,
  options: TextExtractionOptions = {},
): ContractDraftResult => {
  const { clauses, issues: annotationIssues } = annotateContractClauses(text);
  const business = clauses.filter((clause) => clause.category === 'business');
  const computing = clauses.filter((clause) => clause.computesValue);
  const boilerplate = clauses.filter(
    (clause) => clause.category === 'boilerplate',
  );

  if (business.length === 0) {
    const empty = draftFromBusinessText('', {
      ...options,
      source: 'contract',
    });

    return {
      draft: empty.draft,
      issues: [
        ...annotationIssues,
        '整份合约没有读到业务条款：先确认文本里哪一句约定了谁向谁交付什么。',
      ],
    };
  }

  const read = draftFromBusinessText(
    business.map((clause) => `${clause.text}。`).join(''),
    {
      ...options,
      source: 'contract',
      ...(options.modelName === undefined
        ? {}
        : { modelName: options.modelName }),
    },
  );
  const draft = read.draft;
  draft.sourceDocument = {
    text,
    clauses: clauses.map(
      ({ index, text: clauseText, category, reason, charStart, charEnd }) => ({
        index,
        text: clauseText,
        category,
        reason,
        charStart,
        charEnd,
      }),
    ),
  };
  // The row reader retains the verbatim sentence inside its summary. Link only
  // unique exact matches; repeated text is ambiguous, never guessed by offset.
  for (const element of [
    ...draft.contexts,
    ...draft.participants,
    ...draft.roles,
    ...draft.things,
    ...draft.evidences,
    ...draft.fulfillmentPairs,
    ...draft.breachCompensations,
  ]) {
    const snippet = element.provenance;
    if (snippet === undefined) continue;
    const matches = business.filter((clause) =>
      snippet.text.includes(clause.text),
    );
    if (matches.length !== 1) continue;
    const clause = matches[0]!;
    element.provenance = {
      text: clause.text,
      locator: `第 ${clause.index} 句`,
      source: 'contract',
      clauseIndex: clause.index,
      charStart: clause.charStart,
      charEnd: clause.charEnd,
    };
  }
  const issues: string[] = [...annotationIssues, ...read.issues];

  draft.description =
    '由合同条款导入：业务条款落成成对履约，计算条款保留原文供补充派生规则。';
  for (const clause of computing) {
    const noun = domainNounOf(clause.text);
    issues.push(
      `第 ${clause.index} 句包含计算${noun ? `「${noun.label}」` : ''}。请核对原文并补充派生规则、输入来源和目标字段。`,
    );
  }

  if (boilerplate.length > 0) {
    issues.push(
      `已过滤 ${boilerplate.length} 句纯法务条款（管辖、免责、送达等），它们不进入业务模型。`,
    );
  }

  return { draft, issues };
};
