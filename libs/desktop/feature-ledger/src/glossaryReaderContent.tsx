import type { ReactNode } from 'react';
import { Badge, Button, CATEGORY_TOKENS } from '@evidence/desktop-ui-kit';
import { entityKindLabel, type RuleAST } from '@evidence/schema';
import {
  termKey,
  type GlossaryObject,
  type GlossaryProjection,
  type GlossaryTerm,
  type TermRef,
} from './glossaryProjection';
import type { GlossaryQuestion } from './glossaryTypes';

export type OpenTerm = (term: TermRef) => void;

export const objectRef = (entityId: string): TermRef => ({
  kind: 'object',
  entityId,
});

export const ruleKindLabels = {
  derivation: '派生规则',
  precondition: '前置条件',
  invariant: '不变量',
  eligibility: '资格判定',
  completion: '履约完成条件',
  breach: '违约判定',
} satisfies Record<RuleAST['kind'], string>;

export const termCategory = (term: GlossaryTerm): string => {
  if (term.kind === 'object')
    return CATEGORY_TOKENS[term.entity.category].label;
  return term.kind === 'field' ? '字段与指标' : ruleKindLabels[term.rule.kind];
};

export function GlossaryCategory({ term }: { term: GlossaryTerm }) {
  const category = term.kind === 'object' ? term.entity.category : undefined;
  return (
    <Badge variant={category === 'context' ? 'outline' : category}>
      {termCategory(term)}
    </Badge>
  );
}

export function ReaderSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2 border-t border-border pt-3">
      <h3 className="text-control-md font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

export function TermButton({
  term,
  onOpenTerm,
  children,
  label,
  focusKey,
}: {
  term: GlossaryTerm;
  onOpenTerm: OpenTerm;
  children?: ReactNode;
  label?: string;
  focusKey?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className="h-auto min-h-control-xs max-w-full min-w-0 shrink whitespace-normal wrap-anywhere text-left"
      aria-label={label}
      data-glossary-focus={focusKey ?? `term:${termKey(term.ref)}`}
      onClick={() => onOpenTerm(term.ref)}
    >
      {children ?? term.label}
    </Button>
  );
}

export function TermLink({
  projection,
  term,
  onOpenTerm,
  qualify,
  focusKey,
}: {
  projection: GlossaryProjection;
  term: TermRef;
  onOpenTerm: OpenTerm;
  qualify?: boolean;
  focusKey?: string;
}) {
  const entry = projection.byKey.get(termKey(term));
  if (!entry) return <span className="text-muted-foreground">未解析词条</span>;
  return (
    <TermButton term={entry} onOpenTerm={onOpenTerm} focusKey={focusKey}>
      {qualify && entry.kind === 'field'
        ? `${entry.entity.label} · ${entry.label}`
        : entry.label}
    </TermButton>
  );
}

export function TermLinks({
  projection,
  terms,
  onOpenTerm,
  qualify,
}: {
  projection: GlossaryProjection;
  terms: readonly TermRef[];
  onOpenTerm: OpenTerm;
  qualify?: boolean;
}) {
  return (
    <ul role="list" className="flex min-w-0 flex-wrap gap-1">
      {terms.map((term) => (
        <li key={termKey(term)} className="min-w-0">
          <TermLink
            projection={projection}
            term={term}
            onOpenTerm={onOpenTerm}
            qualify={qualify}
          />
        </li>
      ))}
    </ul>
  );
}

const relationshipKinds = {
  plays_role: '扮演角色',
  references: '引用',
  signs: '签约创建',
} satisfies Record<
  GlossaryObject['relationships'][number]['relation']['kind'],
  string
>;

export function RelationshipList({
  relationships,
  projection,
  onOpenTerm,
  engineering,
}: {
  relationships: GlossaryObject['relationships'];
  projection: GlossaryProjection;
  onOpenTerm: OpenTerm;
  engineering: boolean;
}) {
  return (
    <ul role="list" className="flex flex-col gap-1.5">
      {relationships.map(({ relation }) => (
        <li
          key={relation.id}
          className="flex min-w-0 flex-wrap items-center gap-1 text-muted-foreground"
        >
          <TermLink
            projection={projection}
            term={objectRef(relation.sourceRef)}
            onOpenTerm={onOpenTerm}
          />
          <span aria-hidden="true">→</span>
          <span className="wrap-anywhere">{relation.label}</span>
          <span className="wrap-anywhere">
            · {relationshipKinds[relation.kind]}
          </span>
          <span className="sr-only">指向</span>
          <span aria-hidden="true">→</span>
          <TermLink
            projection={projection}
            term={objectRef(relation.targetRef)}
            onOpenTerm={onOpenTerm}
          />
          {engineering ? (
            <code className="wrap-anywhere text-control-xs">
              {relation.kind} · {relation.id}
            </code>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function objectCaption(object: GlossaryObject) {
  return [
    object.label,
    object.context?.label,
    termCategory(object),
    entityKindLabel(object.entity),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function questionForTerms(
  projection: GlossaryProjection,
  terms: readonly [GlossaryTerm] | readonly [GlossaryObject, GlossaryObject],
): GlossaryQuestion | undefined {
  const nodeIds = new Set<string>();
  const labels: string[] = [];
  for (const term of terms) {
    labels.push(
      term.kind === 'field'
        ? `${term.entity.label} · ${term.label}`
        : term.label,
    );
    if (term.kind !== 'rule') {
      nodeIds.add(term.entity.id);
      continue;
    }
    const candidates = Object.values(term.rule.bindings).flatMap((binding) =>
      'ref' in binding ? [binding.ref] : [],
    );
    const target = term.rule.target;
    if (
      target &&
      projection.byKey.has(
        termKey({
          kind: 'field',
          entityId: target.entityRef,
          attribute: target.attribute,
        }),
      )
    ) {
      candidates.push(target.entityRef);
    }
    for (const id of candidates) {
      if (projection.byKey.has(termKey(objectRef(id)))) nodeIds.add(id);
    }
  }
  if (!nodeIds.size) return undefined;

  const question =
    terms.length === 2
      ? `请辨析「${objectCaption(terms[0])}」与「${objectCaption(terms[1])}」，分别在什么场景使用？请依据模型说明两者的角色、业务边界和明确的关系。`
      : `请解释「${labels[0]}」的业务含义、适用场景和模型依据。`;
  return {
    terms: terms.map(({ ref }) => ref),
    nodeIds: [...nodeIds],
    prompt: `${question} 请注明来源，区分模型定义、示例与实际执行，资料不足时说明待核实的部分。只解释，保持模型不变。`,
    labels,
  };
}
