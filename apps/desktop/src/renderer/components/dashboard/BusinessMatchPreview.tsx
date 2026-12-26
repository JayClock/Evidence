import { useDeferredValue, useMemo } from 'react';
import { Badge } from '@evidence/desktop-ui-kit';
import { matchBusinessPatterns } from '@evidence/model-core';

export function BusinessMatchPreview({ content }: { content: string }) {
  const brief = useDeferredValue(content);
  const result = useMemo(
    () => (brief.trim() ? matchBusinessPatterns(brief) : null),
    [brief],
  );
  if (!result) return null;
  const { matches, patterns, questions } = result;
  const candidates = [...matches, ...patterns];
  const checks = new Set([
    ...matches.map(({ assumption }) => `${assumption}？`),
    ...patterns.flatMap((pattern) => pattern.questions),
    ...questions,
  ]);
  if (!candidates.length && !checks.size)
    return (
      <p role="status" className="text-xs text-muted-foreground">
        未匹配到内置模式，仍可按原文起草。
      </p>
    );
  return (
    <section
      aria-label="本地匹配建议"
      aria-busy={brief !== content}
      className="flex flex-col gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs aria-busy:opacity-50"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-muted-foreground">本地建议</span>
        {matches.map(({ archetypeId, title }) => (
          <Badge key={archetypeId} variant="info">
            {title}
          </Badge>
        ))}
        {patterns.map(({ patternId, title }) => (
          <Badge key={patternId} variant="outline">
            {title}
          </Badge>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer text-primary">
          查看匹配依据与待确认问题（{checks.size}）
        </summary>
        <div className="mt-2 flex flex-col gap-1.5 leading-relaxed">
          {candidates.map((candidate) => (
            <p
              key={
                'patternId' in candidate
                  ? candidate.patternId
                  : candidate.archetypeId
              }
            >
              <strong>{candidate.title}</strong> · 命中「
              {candidate.evidence.join('」「')}」。{candidate.reason}
            </p>
          ))}
          <ul className="list-disc pl-4">
            {Array.from(checks, (question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
          <p className="text-muted-foreground">
            建议仅供核对。起草只带入原文，不会自动套用模板。
          </p>
        </div>
      </details>
    </section>
  );
}
