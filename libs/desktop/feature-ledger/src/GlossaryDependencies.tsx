import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@evidence/desktop-ui-kit';
import {
  semanticTermKey as termKey,
  traceGlossaryImpact,
  type GlossaryField,
  type GlossaryImpact,
  type GlossaryProjection,
} from '@evidence/model-core';
import {
  ReaderSection,
  TermLink,
  type OpenTerm,
} from './glossaryReaderContent';

const impactKinds = {
  derivation: '计算依据',
  'rule-read': '读取依据',
  'rule-write': '写入目标',
  reference: '字段引用',
  'capability-output': '能力输出',
} satisfies Record<GlossaryImpact['kind'], string>;

function ImpactRows({
  edges,
  projection,
  onOpenTerm,
}: {
  edges: readonly GlossaryImpact[];
  projection: GlossaryProjection;
  onOpenTerm: OpenTerm;
}) {
  return (
    <ul role="list" className="flex min-w-0 flex-col gap-2">
      {edges.map(({ from, to, via, kind, depth, visited }) => {
        const edgeKey = JSON.stringify([
          termKey(from),
          termKey(to),
          termKey(via),
          kind,
          depth,
        ]);
        return (
          <li key={edgeKey} className="flex min-w-0 flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-1">
              <TermLink
                projection={projection}
                term={from}
                onOpenTerm={onOpenTerm}
                focusKey={`impact:from:${edgeKey}`}
                qualify
              />
              <span className="text-muted-foreground" aria-hidden="true">
                →
              </span>
              <span className="sr-only">指向</span>
              <TermLink
                projection={projection}
                term={to}
                onOpenTerm={onOpenTerm}
                focusKey={`impact:to:${edgeKey}`}
                qualify
              />
              {visited ? <Badge variant="outline">已访问</Badge> : null}
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-1 text-control-xs text-muted-foreground">
              {depth > 1 ? (
                <span className="tabular-nums">第 {depth} 跳 ·</span>
              ) : null}
              <span>{impactKinds[kind]}</span>
              {via.kind === 'rule' &&
              termKey(via) !== termKey(from) &&
              termKey(via) !== termKey(to) ? (
                <TermLink
                  projection={projection}
                  term={via}
                  onOpenTerm={onOpenTerm}
                  focusKey={`impact:via:${edgeKey}`}
                />
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function GlossaryDependencies({
  field,
  projection,
  onOpenTerm,
  expanded: controlledExpanded,
  onExpandedChange,
}: {
  field: GlossaryField;
  projection: GlossaryProjection;
  onOpenTerm: OpenTerm;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}) {
  const [localExpanded, setLocalExpanded] = useState(false);
  const expanded = controlledExpanded ?? localExpanded;
  const [upstream, downstream] = useMemo(() => {
    const depth = expanded ? Infinity : 2;
    return [
      traceGlossaryImpact(projection, field.ref, 'upstream', depth),
      traceGlossaryImpact(projection, field.ref, 'downstream', depth),
    ];
  }, [expanded, field.ref, projection]);
  const directUpstream = upstream.filter(({ depth }) => depth === 1);
  const directDownstream = downstream.filter(({ depth }) => depth === 1);
  const indirectUpstream = upstream.filter(({ depth }) => depth > 1);
  const indirectDownstream = downstream.filter(({ depth }) => depth > 1);

  return (
    <>
      <ReaderSection title="直接上游">
        {directUpstream.length ? (
          <ImpactRows
            edges={directUpstream}
            projection={projection}
            onOpenTerm={onOpenTerm}
          />
        ) : (
          <p className="text-muted-foreground">暂无可核实的直接上游</p>
        )}
      </ReaderSection>
      <ReaderSection title="直接下游">
        {directDownstream.length ? (
          <ImpactRows
            edges={directDownstream}
            projection={projection}
            onOpenTerm={onOpenTerm}
          />
        ) : (
          <p className="text-muted-foreground">暂无可核实的直接下游</p>
        )}
      </ReaderSection>
      {indirectUpstream.length || indirectDownstream.length ? (
        <Collapsible
          open={expanded}
          onOpenChange={(open) => {
            if (controlledExpanded === undefined) setLocalExpanded(open);
            onExpandedChange?.(open);
          }}
          className="flex min-w-0 flex-col gap-2 border-t border-border pt-3"
        >
          <h3>
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                size="xs"
                variant="outline"
                data-glossary-focus="indirect-impact"
              >
                {expanded ? '收起间接依赖' : '展开间接依赖'}
              </Button>
            </CollapsibleTrigger>
          </h3>
          <CollapsibleContent className="flex min-w-0 flex-col gap-3">
            {expanded && indirectUpstream.length ? (
              <div>
                <h4 className="text-control font-medium text-foreground">
                  间接上游
                </h4>
                <ImpactRows
                  edges={indirectUpstream}
                  projection={projection}
                  onOpenTerm={onOpenTerm}
                />
              </div>
            ) : null}
            {expanded && indirectDownstream.length ? (
              <div>
                <h4 className="text-control font-medium text-foreground">
                  间接下游
                </h4>
                <ImpactRows
                  edges={indirectDownstream}
                  projection={projection}
                  onOpenTerm={onOpenTerm}
                />
              </div>
            ) : null}
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </>
  );
}
