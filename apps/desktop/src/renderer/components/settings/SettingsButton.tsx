import { Settings2 } from 'lucide-react';
import { Button } from '@evidence/desktop-ui-kit';
import { useAiConfiguration } from '../../state/AiConfiguration';

export function SettingsButton() {
  const ai = useAiConfiguration();
  if (!ai) return null;
  const isMac = window.evidenceAPI.system.platform === 'darwin';
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="打开设置"
      aria-keyshortcuts={isMac ? 'Meta+,' : 'Control+,'}
      title={`打开设置（${isMac ? '⌘,' : 'Ctrl+,'}）`}
      onClick={ai.openUnifiedSettings}
    >
      <Settings2 aria-hidden="true" className="size-4" />
    </Button>
  );
}
