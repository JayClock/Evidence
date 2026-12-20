import { useState } from 'react';
import { WorkbenchDialog } from '@evidence/desktop-ui-kit';
import type {
  SupportingCredential,
  SupportingStoryTarget,
} from '../../model/supportingStorySources';
import { StorySourceList } from './StorySourceList';

export function SupportingSourceDialog({
  title,
  credential,
  onClose,
  onLocate,
}: {
  title: string;
  credential: SupportingCredential;
  onClose: () => void;
  onLocate: (target: SupportingStoryTarget) => boolean;
}) {
  const [target, setTarget] = useState<SupportingStoryTarget>();
  const [changed, setChanged] = useState(false);
  return (
    <WorkbenchDialog
      size="md"
      open={!target}
      busy={false}
      title={title}
      description="支撑域 · 凭证来源 · 只读"
      onClose={onClose}
      onExited={() => {
        if (!target) return;
        const current = credential.targets.find(
          ({ flowId, stepRef, fieldName, candidate }) =>
            flowId === target.flowId &&
            stepRef === target.stepRef &&
            fieldName === target.fieldName &&
            candidate === target.candidate,
        );
        if (current && onLocate(current)) onClose();
        else {
          setTarget(undefined);
          setChanged(true);
        }
      }}
    >
      <div className="min-h-0 space-y-2 overflow-y-auto text-xs">
        {changed && <p role="status">来源字段已变化，请重新选择。</p>}
        {credential.targets.some(({ candidate }) => candidate) && (
          <p className="text-muted-foreground">
            模型只关联了凭证。请从故事中已有的候选字段选择核对位置。
          </p>
        )}
        {credential.targets.length ? (
          <StorySourceList
            sources={credential.targets}
            onOpenSource={setTarget}
          />
        ) : (
          <p className="text-muted-foreground">暂无可定位的故事字段。</p>
        )}
      </div>
    </WorkbenchDialog>
  );
}
