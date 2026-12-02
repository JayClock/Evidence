import { Button, Card } from '@evidence-poc/desktop-ui-kit';
import { Sparkles } from 'lucide-react';

export const HeroIngestionCard = ({ onOpen }: { onOpen: () => void }) => (
  <Card className="flex flex-col items-start gap-3 border-border-strong p-5">
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-white"
      >
        <Sparkles className="size-4" />
      </span>
      <div>
        <h3 className="text-[13px] font-bold text-foreground">
          从业务文档起草模型
        </h3>
        <p className="text-[11px] text-muted-foreground">
          支持业务需求、合同原文、服务蓝图和接口说明
        </p>
      </div>
    </div>
    <p className="text-xs leading-relaxed text-secondary-foreground">
      选择或拖入本地文件，也可粘贴业务原文。新建空白项目后，直接在画布中起草并审阅
      AI 修改。
    </p>
    <Button
      className="rounded-md px-3.5 text-xs font-medium"
      onClick={onOpen}
      size="md"
      type="button"
      variant="default"
    >
      导入原文并 AI 起草
    </Button>
  </Card>
);
