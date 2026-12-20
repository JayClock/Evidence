// Upstream registry source: https://r.assistant-ui.com/follow-up-suggestions.json
'use client';

import {
  AuiIf,
  SuggestionPrimitive,
  ThreadPrimitive,
} from '@assistant-ui/react';
import { Button } from '@evidence/desktop-ui-kit';

export const ThreadFollowupSuggestions = ({
  onSelect,
}: {
  onSelect: (id: string) => void;
}) => (
  <AuiIf
    condition={(s) =>
      !s.thread.isRunning && !s.composer.text && s.thread.suggestions.length > 0
    }
  >
    <div
      role="group"
      aria-label="建议问题"
      className="aui-thread-followup-suggestions flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 [scrollbar-width:none]"
    >
      <ThreadPrimitive.Suggestions>
        {({ suggestion }) => (
          <Button
            key={suggestion.label}
            type="button"
            variant="outline"
            size="xs"
            title={suggestion.title}
            className="aui-thread-followup-suggestion h-auto min-h-6 max-w-full shrink-0 whitespace-normal text-left wrap-anywhere focus-visible:ring-inset"
            onClick={() => onSelect(suggestion.label)}
          >
            <SuggestionPrimitive.Title />
          </Button>
        )}
      </ThreadPrimitive.Suggestions>
    </div>
  </AuiIf>
);
