import { ipcMain } from 'electron';

import {
  annotateContractClauses,
  compileIngestionDraft,
  draftFromBusinessText,
  draftFromContract,
  layoutDomainModel,
  parseBlueprint,
  readIngestionDraftJson,
} from '@evidence-poc/evidence-ingestion';
import {
  buildIngestionPrompt,
  type StatelessCompleter,
} from '@evidence-poc/evidence-agent';
import {
  formatIssue,
  strictValidateDomainModel,
  type IngestionDraft,
} from '@evidence-poc/evidence-schema';

import { EVIDENCE_INGESTION_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/ipc';
import type {
  CompileDraftInput,
  CompileDraftOutcome,
  IngestDraftInput,
  IngestDraftResult,
} from '@evidence-poc/desktop-contracts/ingestion';
import type { ProjectStore } from './projectStore';

export interface IngestionIpcOptions {
  projectStore: Pick<ProjectStore, 'createFromDocument'>;
  completer?: StatelessCompleter;
  timeoutMs?: number;
  openEditorWindow?: (rootPath: string) => unknown;
}

/**
 * Reads business prose into a draft, preferring a model when one is configured.
 *
 * A model failure is not fatal: the offline reader runs and the result carries
 * both the model's error and the fact that the reading came from the built-in
 * vocabulary. Silently returning an empty draft would look like "the text said
 * nothing", which is a different problem.
 */
export const readDraft = async (
  input: IngestDraftInput,
  completer?: StatelessCompleter,
  timeoutMs = 120_000,
): Promise<IngestDraftResult> => {
  const modelName = input.modelName;

  if (input.kind === 'contract') {
    const { clauses } = annotateContractClauses(input.content);
    const read = draftFromContract(input.content, {
      ...(modelName === undefined ? {} : { modelName }),
    });

    return {
      success: true,
      draft: read.draft,
      reader: 'contract',
      annotations: clauses,
      issues: read.issues,
    };
  }

  let modelIssues: string[] = [];
  if (completer !== undefined && input.kind === 'text') {
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      const prompt = buildIngestionPrompt({
        text: input.content,
        ...(modelName === undefined ? {} : { modelName }),
      });
      const reply = await completer.complete({ ...prompt, signal });
      signal.throwIfAborted();
      const read = readIngestionDraftJson(reply);

      if (read.success) {
        return {
          success: true,
          draft: read.draft,
          reader: 'text-model',
          issues: read.issues,
        };
      }

      modelIssues = [
        `模型返回的内容无法读成草稿（${read.error}），已改用本地读法。`,
        ...read.issues,
      ];
    } catch (error) {
      const message =
        signal.aborted && error === signal.reason
          ? '读取超时'
          : error instanceof Error
            ? error.message
            : String(error);
      modelIssues = [`模型读取失败（${message}），已改用本地读法。`];
    }
  }

  if (input.kind === 'blueprint') {
    const parsed = parseBlueprint(input.content, {
      ...(modelName === undefined ? {} : { modelName }),
      format: input.format ?? 'auto',
    });

    return parsed.success
      ? {
          success: true,
          draft: parsed.draft,
          reader: 'blueprint',
          issues: parsed.issues.map((issue) => issue.message),
        }
      : {
          success: false,
          error: parsed.error,
          issues: parsed.issues.map((issue) => issue.message),
        };
  }

  const rules = draftFromBusinessText(input.content, {
    ...(modelName === undefined ? {} : { modelName }),
    source: 'unknown',
  });

  return {
    success: true,
    draft: rules.draft,
    reader: 'text-rules',
    issues: [...modelIssues, ...rules.issues],
  };
};

/**
 * Compiles a reviewed draft and writes it as a project.
 *
 * The layout travels with the response so the first canvas paint needs no
 * second pass; the compiler's findings travel too, because "we dropped your
 * contract" is something the user has to see before trusting the result.
 */
export const compileDraft = async (
  input: CompileDraftInput,
  projectStore: Pick<ProjectStore, 'createFromDocument'>,
): Promise<CompileDraftOutcome> => {
  const name =
    input.name.trim().length > 0 ? input.name.trim() : '文本导入的履约模型';
  const draft: IngestionDraft = {
    ...input.draft,
    modelName: name,
  };

  const compiled = compileIngestionDraft(draft, {
    modelId: input.modelId ?? modelIdFrom(name),
  });
  const issues = compiled.issues.map((issue) => issue.message);

  // Nothing to write is a reading failure, not an empty model: saving a blank
  // tree would look like the text said nothing and leave the user with a
  // project they cannot explain.
  if (compiled.document.entities.length === 0) {
    return {
      success: false,
      error:
        '没有读到可以落地的业务对象：先确认文中哪一句确立了合约关系，再重新读取。',
      issues,
    };
  }

  const validation = strictValidateDomainModel(compiled.document);
  if (!validation.valid) {
    const findings = validation.issues.map(formatIssue);
    return {
      success: false,
      error: `草稿校验失败。${findings[0]}`,
      issues: [...issues, ...findings],
    };
  }
  const created = await projectStore.createFromDocument({
    targetPath: input.targetPath,
    document: compiled.document,
  });

  if (!created.success) {
    return {
      success: false,
      error: created.error,
      issues,
    };
  }

  return {
    success: true,
    project: created.project,
    document: compiled.document,
    layout: layoutDomainModel(compiled.document),
    issues,
  };
};

const modelIdFrom = (name: string): string => {
  const slug = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');

  return /^[a-z]/.test(slug) ? slug : 'ingested-model';
};

/** Registers the ingestion surface; reading and writing stay in this process. */
export const registerIngestionIpc = ({
  projectStore,
  completer,
  timeoutMs,
  openEditorWindow,
}: IngestionIpcOptions): void => {
  ipcMain.handle(
    EVIDENCE_INGESTION_IPC_CHANNELS.draft,
    async (_event, input: IngestDraftInput) =>
      readDraft(input, completer, timeoutMs),
  );

  ipcMain.handle(
    EVIDENCE_INGESTION_IPC_CHANNELS.compile,
    async (_event, input: CompileDraftInput) => {
      const outcome = await compileDraft(input, projectStore);

      if (outcome.success) {
        openEditorWindow?.(outcome.project.rootPath);
      }

      return outcome;
    },
  );
};
