import type { ReactNode } from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { Button } from '@evidence/desktop-ui-kit';
import type { EditorSurfaces } from './useEditorSurfaces';

export const RightContextPanel = ({
  layout,
  children,
}: {
  layout: EditorSurfaces['layout'];
  children: ReactNode;
}) => (
  <aside
    id="workbench-context"
    data-region="right-context-panel"
    hidden={layout.inspectorSize === 'collapsed'}
    aria-label="上下文面板"
    className="relative col-start-3 row-start-1 min-h-0 min-w-0 border-l border-border bg-surface"
  >
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={layout.inspectorSize === 'wide' ? '还原面板宽度' : '加宽面板'}
      className="absolute top-2 right-2.5 z-10"
      onClick={layout.toggleInspectorWidth}
    >
      {layout.inspectorSize === 'wide' ? (
        <PanelRightClose aria-hidden="true" className="size-4" />
      ) : (
        <PanelRightOpen aria-hidden="true" className="size-4" />
      )}
    </Button>
    {children}
  </aside>
);
