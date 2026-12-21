import { useId, type ReactNode, type Ref } from 'react';
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@evidence/desktop-ui-kit';
import {
  semanticTermKey as termKey,
  type GlossaryObject,
  type GlossaryOccurrence,
  type GlossaryProjection,
  type SemanticTerm as TermRef,
} from '@evidence/model-core';
import {
  GlossaryCategory,
  objectCaption,
  objectRef,
  questionForTerms,
  termMeaning,
  ReaderSection,
  RelationshipList,
  TermButton,
  TermLinks,
  type OpenTerm,
} from './glossaryReaderContent';
import {
  occurrenceKey,
  occurrenceTitle,
  storyOccurrenceCount,
} from './GlossaryStories';
import type { GlossaryQuestion } from './glossaryTypes';

export interface GlossaryComparisonProps {
  projection: GlossaryProjection;
  left: GlossaryObject;
  rightRef?: TermRef;
  occurrences: ReadonlyMap<string, readonly GlossaryOccurrence[]>;
  occurrenceCounts?: ReadonlyMap<string, number>;
  engineering: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  onCompareTermChange: (term: TermRef | undefined) => void;
  onClose: () => void;
  onOpenTerm: OpenTerm;
  onAskAI?: (question: GlossaryQuestion) => void;
}

export function GlossaryComparison({
  projection,
  left,
  rightRef,
  occurrences,
  occurrenceCounts,
  engineering,
  headingRef,
  onCompareTermChange,
  onClose,
  onOpenTerm,
  onAskAI,
}: GlossaryComparisonProps) {
  const selectId = useId();
  const leftKey = termKey(left.ref);
  const candidate = rightRef && projection.byKey.get(termKey(rightRef));
  const right =
    candidate?.kind === 'object' && termKey(candidate.ref) !== leftKey
      ? candidate
      : undefined;
  const related = new Set(
    left.relationships.flatMap(({ entity }) => (entity ? [entity.id] : [])),
  );
  const suggestions: GlossaryObject[] = [];
  const others: GlossaryObject[] = [];
  for (const object of projection.objects) {
    if (object.entity.id === left.entity.id) continue;
    (related.has(object.entity.id) ? suggestions : others).push(object);
  }
  const relationships = right
    ? left.relationships.filter(({ entity }) => entity?.id === right.entity.id)
    : [];
  const question =
    onAskAI && right ? questionForTerms([left, right]) : undefined;
  const group = (label: string, objects: GlossaryObject[]) =>
    objects.length ? (
      <SelectGroup aria-label={label}>
        <div
          aria-hidden="true"
          className="px-2 py-1 text-control-xs text-muted-foreground"
        >
          {label}
        </div>
        {objects.map((object) => (
          <SelectItem key={termKey(object.ref)} value={termKey(object.ref)}>
            {objectCaption(object)}
          </SelectItem>
        ))}
      </SelectGroup>
    ) : null;

  const termLinks = (terms: readonly TermRef[]) =>
    terms.length ? (
      <TermLinks
        projection={projection}
        terms={terms}
        onOpenTerm={onOpenTerm}
      />
    ) : (
      '—'
    );
  const rows: [string, (object: GlossaryObject) => ReactNode][] = [
    ['分类', (object) => <GlossaryCategory term={object} />],
    [
      '词义',
      (object) => {
        const meaning = termMeaning(object);
        return (
          <>
            {meaning.text ?? '暂无定义'}
            {meaning.source === 'relationships' ? (
              <span className="block text-muted-foreground">根据模型整理</span>
            ) : null}
          </>
        );
      },
    ],
    [
      '业务边界',
      (object) =>
        termLinks(object.context ? [objectRef(object.context.id)] : []),
    ],
    [
      '涉及角色',
      (object) => termLinks(object.roles.map(({ id }) => objectRef(id))),
    ],
    ['字段', (object) => termLinks(object.fields.map(({ ref }) => ref))],
    ['相关规则', (object) => termLinks(object.rules.map(({ ref }) => ref))],
    [
      '故事实例',
      (object) => {
        const key = termKey(object.ref);
        const examples = occurrences.get(key);
        return examples?.length ? (
          <>
            <p className="mb-1 tabular-nums">
              {occurrenceCounts?.get(key) ?? storyOccurrenceCount(examples)}{' '}
              处故事实例
            </p>
            <ul
              role="list"
              className="flex flex-col gap-1 text-muted-foreground"
            >
              {examples.map((example) => (
                <li key={occurrenceKey(example)}>{occurrenceTitle(example)}</li>
              ))}
            </ul>
          </>
        ) : (
          '暂无故事实例'
        );
      },
    ],
  ];
  if (engineering) {
    rows.push([
      '模型标识',
      (object) => (
        <code>
          {object.entity.key}
          <br />
          {object.entity.id}
        </code>
      ),
    ]);
  }
  rows.push([
    '查阅',
    (object) => (
      <TermButton
        term={object}
        onOpenTerm={onOpenTerm}
        label={`查看词条 · ${objectCaption(object)}`}
      >
        查看词条
      </TermButton>
    ),
  ]);

  return (
    <article className="flex min-w-0 flex-col gap-4 p-4 text-control leading-relaxed text-secondary-foreground sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h2
          ref={headingRef}
          tabIndex={-1}
          data-glossary-heading
          className="text-lg font-semibold text-foreground focus-visible:outline-ring"
        >
          概念辨析
        </h2>
        <Button type="button" size="xs" variant="ghost" onClick={onClose}>
          返回词条
        </Button>
      </header>
      <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-border bg-background p-3">
        <span className="min-w-0 wrap-anywhere font-medium text-foreground">
          {objectCaption(left)}
        </span>
        <Label htmlFor={selectId}>对比概念</Label>
        <Select
          value={right ? termKey(right.ref) : ''}
          onValueChange={(key) =>
            onCompareTermChange(projection.byKey.get(key)?.ref)
          }
        >
          <SelectTrigger id={selectId} className="w-auto max-w-full min-w-0">
            <SelectValue placeholder="选择另一概念" />
          </SelectTrigger>
          <SelectContent position="popper">
            {group('建议搭配', suggestions)}
            {group('其他概念', others)}
          </SelectContent>
        </Select>
      </div>
      {rightRef && !right ? (
        <p role="status">原对比词条已失效，请重新选择。</p>
      ) : null}
      {right ? (
        <>
          {relationships.length ? (
            <ReaderSection title="模型中的直接关系">
              <RelationshipList
                relationships={relationships}
                projection={projection}
                onOpenTerm={onOpenTerm}
                engineering={engineering}
              />
            </ReaderSection>
          ) : null}
          <Table className="table-fixed">
            <caption className="sr-only">概念辨析</caption>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead scope="col" className="w-1/5">
                  核对项
                </TableHead>
                <TableHead
                  scope="col"
                  aria-label={`左侧 · ${objectCaption(left)}`}
                >
                  左侧 · {left.label}
                </TableHead>
                <TableHead
                  scope="col"
                  aria-label={`右侧 · ${objectCaption(right)}`}
                >
                  右侧 · {right.label}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(([label, render]) => (
                <TableRow key={label}>
                  <TableHead scope="row" className="align-top pt-1">
                    {label}
                  </TableHead>
                  <TableCell>{render(left)}</TableCell>
                  <TableCell>{render(right)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {question && onAskAI ? (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="default"
                data-glossary-focus="ask-compare"
                onClick={() => onAskAI(question)}
              >
                请 AI 辨析
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </article>
  );
}
