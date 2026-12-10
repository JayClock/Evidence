import Papa from 'papaparse';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import {
  normalizeDraftEvidenceKind,
  type IngestionDraft,
} from '@evidence/schema';

import {
  assembleDraftFromRows,
  type DraftOwnershipOptions,
  type DraftRow,
} from './draftAssembly.js';

/**
 * Service blueprint columns accepted by the importer.
 *
 * The variant table is deliberately close to what a business workshop already
 * produces: a stage, an activity, the document the step leaves behind, who
 * signs it and what it is about. Everything else in the draft is derived from
 * those five columns.
 */
export const BLUEPRINT_COLUMNS = [
  'stage',
  'activity',
  'fulfillmentAction',
  'respondsTo',
  'evidence',
  'kind',
  'party',
  'thing',
  'system',
] as const;

export type BlueprintColumn = (typeof BLUEPRINT_COLUMNS)[number];

/**
 * Header spellings each column accepts.
 *
 * A workshop table is written by people, so the header is matched by
 * containment instead of equality: `阶段 (Stage)` and `Stage` both land on
 * `stage`.
 */
const COLUMN_ALIASES: Readonly<Record<BlueprintColumn, readonly string[]>> = {
  stage: ['阶段', 'stage', '环节'],
  activity: [
    '活动',
    '客户旅程',
    '前台',
    '行为',
    'activity',
    'touchpoint',
    'journey',
  ],
  fulfillmentAction: ['履约动作', 'fulfillment action', 'obligation'],
  evidence: ['业务凭证', '凭证', '单据', 'evidence', 'document'],
  respondsTo: ['回应上一轮', '回应凭证', 'responds to', 'preceding round'],
  kind: ['凭证类型', '类型', 'type', 'kind'],
  party: ['当事人', '责任人', '参与人', 'party', 'owner', 'actor'],
  thing: ['标的物', '标的', '对象', 'thing', 'object', 'subject'],
  system: ['支撑系统', '系统', 'support', 'system'],
};

export interface BlueprintIssue {
  /** 1-based row number in the source, or absent when the issue is the table. */
  line?: number;
  message: string;
}

export interface BlueprintParseOptions extends DraftOwnershipOptions {
  modelName?: string;
  contractContextLabel?: string;
  preContractContextLabel?: string;
  domainContextLabel?: string;
}

export interface BlueprintParseSuccess {
  success: true;
  draft: IngestionDraft;
  issues: readonly BlueprintIssue[];
}

export interface BlueprintParseFailure {
  success: false;
  error: string;
  issues: readonly BlueprintIssue[];
}

export type BlueprintParseResult =
  | BlueprintParseSuccess
  | BlueprintParseFailure;

type TableRow = { line: number; cells: string[] };
const markdown = unified().use(remarkParse).use(remarkGfm);
type MarkdownRoot = ReturnType<typeof markdown.parse>;

type MarkdownNode = {
  type: string;
  children?: readonly MarkdownNode[];
  value?: unknown;
  alt?: string | null;
};
const cellText = (node: MarkdownNode): string =>
  typeof node.value === 'string'
    ? node.value
    : (node.alt ?? node.children?.map(cellText).join('') ?? '');

function markdownRows(content: string): TableRow[] {
  type Block = MarkdownRoot['children'][number];
  function firstTable(
    nodes: readonly Block[],
  ): Extract<Block, { type: 'table' }> | undefined {
    for (const node of nodes) {
      if (node.type === 'table') return node;
      if (node.type === 'blockquote') {
        const table = firstTable(node.children);
        if (table) return table;
      } else if (node.type === 'list') {
        for (const item of node.children) {
          const table = firstTable(item.children);
          if (table) return table;
        }
      }
    }
    return undefined;
  }
  return (
    firstTable(markdown.parse(content).children)?.children.map((row) => ({
      line: row.position?.start.line ?? 1,
      cells: row.children.map(cellText),
    })) ?? []
  );
}

function csvRows(content: string, issues: BlueprintIssue[]): TableRow[] {
  const source = content.replace(/^\uFEFF/, '');
  const rows: TableRow[] = [];
  let offset = 0;
  let line = 1;
  Papa.parse<string[]>(source, {
    delimiter: ',',
    // Observe blank records too so diagnostics retain physical source lines.
    step({ data, errors, meta }) {
      for (const error of errors) issues.push({ line, message: error.message });
      if (data.join('').trim()) rows.push({ line, cells: data });
      line +=
        source.slice(offset, meta.cursor).match(/\r\n|\r|\n/g)?.length ?? 0;
      offset = meta.cursor;
    },
  });
  return rows;
}

const normalizeHeader = (cell: string): string =>
  cell.toLowerCase().replaceAll(/[\s()（）[\]【】]/g, '');

const matchColumn = (header: string): BlueprintColumn | undefined =>
  BLUEPRINT_COLUMNS.find((column) =>
    COLUMN_ALIASES[column].some((alias) =>
      header.includes(normalizeHeader(alias)),
    ),
  );

const splitNames = (cell: string): string[] =>
  cell
    .split(/[,，、/;；]|和|与/)
    .map((name) => name.trim())
    .filter((name) => name.length > 0);

interface ParsedTable {
  rows: DraftRow[];
  issues: BlueprintIssue[];
}

const readTable = (
  content: string,
  format: 'markdown' | 'csv' | 'auto',
): ParsedTable => {
  const issues: BlueprintIssue[] = [];
  const gfm = format === 'csv' ? [] : markdownRows(content);
  const [headerLine, ...bodyLines] =
    format === 'markdown' || gfm.length > 0 ? gfm : csvRows(content, issues);
  if (!headerLine)
    return {
      rows: [],
      issues: [...issues, { message: '没有读到任何表格行。' }],
    };

  const columnIndex = new Map<BlueprintColumn, number>();

  headerLine.cells.forEach((cell, index) => {
    const column = matchColumn(normalizeHeader(cell));

    if (column !== undefined && !columnIndex.has(column)) {
      columnIndex.set(column, index);
    }
  });

  if (columnIndex.size === 0) {
    issues.push({
      line: headerLine.line,
      message:
        '表头没有可识别的列，至少需要「业务凭证 / 凭证」列；支持阶段、活动、凭证类型、当事人、标的物。',
    });
    return { rows: [], issues };
  }

  const columnValue = (
    cells: readonly string[],
    column: BlueprintColumn,
  ): string => {
    const index = columnIndex.get(column);

    return index === undefined ? '' : (cells[index] ?? '').trim();
  };

  const rows: DraftRow[] = [];

  for (const { line, cells } of bodyLines) {
    const evidenceLabel = columnValue(cells, 'evidence');

    if (evidenceLabel.length === 0) {
      issues.push({ line, message: '该行缺少业务凭证名称，已跳过。' });
      continue;
    }

    const rawKind = columnValue(cells, 'kind');
    const kind =
      rawKind.length === 0 ? undefined : normalizeDraftEvidenceKind(rawKind);

    if (rawKind.length > 0 && kind === undefined) {
      issues.push({
        line,
        message: `凭证类型「${rawKind}」无法识别，将由凭证名称推断。`,
      });
    }

    const thing = columnValue(cells, 'thing');
    const fulfillmentAction = columnValue(cells, 'fulfillmentAction');
    const respondsTo = columnValue(cells, 'respondsTo');

    rows.push({
      line,
      stage: columnValue(cells, 'stage') || '未分阶段',
      activity: columnValue(cells, 'activity'),
      ...(fulfillmentAction ? { fulfillmentAction } : {}),
      evidence: evidenceLabel,
      ...(kind === undefined ? {} : { kind }),
      parties: splitNames(columnValue(cells, 'party')),
      ...(thing.length === 0
        ? {}
        : {
            things: thing
              .split(/[,，、;；]/u)
              .map((name) => name.trim())
              .filter(Boolean),
          }),
      ...(respondsTo ? { respondsTo } : {}),
    });
  }

  return { rows, issues };
};

/**
 * Reads a service blueprint table into an ingestion draft.
 *
 * Table reading stays here; the three structural readings (contract split,
 * request/confirmation pairing, two Party Roles) are shared with the prose
 * reader in {@link assembleDraftFromRows}. The support-system column is accepted
 * so a real workshop table parses, but it is not compiled: a supporting system
 * becomes a change point later, never an evidence.
 */
export const parseBlueprint = (
  content: string,
  options: BlueprintParseOptions & {
    format?: 'markdown' | 'csv' | 'auto';
  } = {},
): BlueprintParseResult => {
  const { rows, issues } = readTable(content, options.format ?? 'auto');

  if (rows.length === 0) {
    return {
      success: false,
      error: '没有读到可用的蓝图行，请检查表头是否包含「业务凭证 / 凭证」列。',
      issues,
    };
  }

  const assembled = assembleDraftFromRows(rows, {
    ...options,
    modelName: options.modelName ?? '服务蓝图履约模型',
    source: 'blueprint',
    description:
      '由服务蓝图变种导入：阶段与活动落成凭证，合约前后的边界按合同行切分。',
  });

  return {
    success: true,
    draft: assembled.draft,
    issues: [...issues, ...assembled.issues.map((message) => ({ message }))],
  };
};
