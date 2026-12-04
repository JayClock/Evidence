// Upstream registry source: https://r.assistant-ui.com/follow-up-suggestions.json
'use client';

import {
  AuiIf,
  SuggestionPrimitive,
  ThreadPrimitive,
} from '@assistant-ui/react';
import { Button } from '@evidence-poc/desktop-ui-kit';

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
      className="aui-thread-followup-suggestions mb-1.5 flex flex-wrap gap-1.5"
    >
      <ThreadPrimitive.Suggestions>
        {({ suggestion }) => (
          <SuggestionPrimitive.Trigger send clearComposer={false} asChild>
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="aui-thread-followup-suggestion"
            >
              <SuggestionPrimitive.Title />
              {suggestion.label && <SuggestionPrimitive.Description />}
            </Button>
          </SuggestionPrimitive.Trigger>
        )}
      </ThreadPrimitive.Suggestions>
    </div>
  </AuiIf>
);
