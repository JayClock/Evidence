// Upstream registry source: https://r.assistant-ui.com/follow-up-suggestions.json
'use client';

import {
  AuiIf,
  SuggestionPrimitive,
  ThreadPrimitive,
} from '@assistant-ui/react';
import { Button } from '@evidence-poc/desktop-ui-kit';

import { Sparkles } from 'lucide-react';

export const ThreadFollowupSuggestions = ({
  'aria-label': label = '建议问题',
}: {
  'aria-label'?: string;
}) => (
  <AuiIf
    condition={(s) => !s.thread.isRunning && s.thread.suggestions.length > 0}
  >
    <div
      role="group"
      aria-label={label}
      className="aui-thread-followup-suggestions mb-1.5 flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 [scrollbar-width:none]"
    >
      <ThreadPrimitive.Suggestions>
        {({ suggestion }) => (
          <SuggestionPrimitive.Trigger send clearComposer={false} asChild>
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="aui-thread-followup-suggestion shrink-0 rounded-full bg-background whitespace-nowrap text-secondary-foreground hover:border-primary hover:bg-accent hover:text-primary focus-visible:ring-inset"
            >
              <Sparkles aria-hidden className="size-3 text-primary" />
              <SuggestionPrimitive.Title />
              {suggestion.label && <SuggestionPrimitive.Description />}
            </Button>
          </SuggestionPrimitive.Trigger>
        )}
      </ThreadPrimitive.Suggestions>
    </div>
  </AuiIf>
);
