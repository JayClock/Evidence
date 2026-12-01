import { Sparkles } from 'lucide-react';
import { KbdChord } from '@evidence-poc/desktop-ui-kit';
import {
  CanvasPromptForm,
  type CanvasComposerControls,
} from './CanvasPromptForm';

export const CanvasStormingBar = (controls: CanvasComposerControls) => (
  <section
    data-canvas-control=""
    data-canvas-ai="global"
    data-evidence-capture-hide=""
    className="absolute inset-x-3 top-1/2 z-30 mx-auto flex max-w-xl -translate-y-1/2 flex-col gap-2 rounded-lg border border-border bg-surface p-4 shadow-hud"
  >
    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
      <Sparkles className="size-4 text-primary" aria-hidden="true" />
      业务场景头脑风暴
      <span aria-hidden="true" className="ml-auto font-normal">
        <KbdChord chord="⌘+Shift+K" />
      </span>
    </h2>
    <p className="text-xs text-secondary-foreground">
      输入业务场景或粘贴合同文本，将有依据的凭证放入对应上下文。
    </p>
    <CanvasPromptForm
      {...controls}
      multiline
      placeholder="例如：买家询价，摊主报价 20 元，双方达成口头协议……"
    />
  </section>
);
