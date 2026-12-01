import { useId, useState } from 'react';
import {
  SelectField,
  SelectItem,
  Input,
  Label,
  Button,
} from '@evidence-poc/desktop-ui-kit';
import {
  TERMINAL_REMEDY_KINDS,
  TERMINAL_REMEDY_LABELS,
  type TerminalRemedyKind,
} from '@evidence-poc/evidence-schema';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';

const OutcomeChoice = ({
  label,
  description,
  checked,
  onSelect,
}: {
  label: string;
  description: string;
  checked: boolean;
  onSelect: () => void;
}) => {
  const id = useId();
  return (
    <Label className="grid flex-1 cursor-pointer grid-cols-[auto_1fr] items-baseline gap-x-2 gap-y-1 rounded-md border border-border p-2 has-checked:border-primary">
      <input
        type="radio"
        name="kind"
        checked={checked}
        aria-labelledby={id}
        aria-describedby={`${id}-help`}
        onChange={onSelect}
      />
      <span id={id} className="font-medium">
        {label}
      </span>
      <span id={`${id}-help`} className="col-start-2 text-muted-foreground">
        {description}
      </span>
    </Label>
  );
};

function outcomeError(cause: unknown) {
  const message = cause instanceof Error ? cause.message : '';
  if (message.includes('已有处理分支'))
    return '这个触发条件已有处置分支，请核对已有约定。';
  if (message.includes('已变化'))
    return '模型或当前步骤已变化，请重新推演后保存。';
  return '分支未能保存，请复核触发条件和处置约定后重试。';
}

type OutcomeDraft = NonNullable<StoryPlaybackController['extractedDraft']>;

const handoffNames: Record<TerminalRemedyKind, string> = {
  contract_termination: 'Contract Termination Notice',
  arbitration: 'Arbitration Referral',
  lawsuit: 'Litigation Referral',
};

function TextField({
  label,
  name,
  initial,
  required = false,
}: {
  label: string;
  name: string;
  initial?: string;
  required?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        defaultValue={initial}
        required={required}
        pattern={required ? '.*\\S.*' : undefined}
      />
    </div>
  );
}

function RoleField({
  label,
  name,
  initial,
  roles,
}: {
  label: string;
  name: string;
  initial?: string;
  roles: StoryPlaybackController['availableRoles'];
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <SelectField
        placeholder="待明确"
        id={id}
        name={name}
        defaultValue={initial ?? ''}
      >
        <SelectItem value="">待明确</SelectItem>
        {roles.map(({ id, label }) => (
          <SelectItem key={id} value={id}>
            {label}
          </SelectItem>
        ))}
      </SelectField>
    </div>
  );
}

const BreachOutcomeForm = ({
  formId,
  playback,
  extractedDraft,
}: {
  formId: string;
  extractedDraft?: OutcomeDraft;
  playback: StoryPlaybackController;
}) => {
  const id = useId();
  const pair =
    extractedDraft?.kind === 'compensation_pair' ? extractedDraft : undefined;
  const terminal =
    extractedDraft?.kind === 'terminal_escalation' ? extractedDraft : undefined;
  const [compensation, setCompensation] = useState(!terminal);
  const [remedy, setRemedy] = useState<TerminalRemedyKind | ''>(
    terminal?.remedyKind ?? '',
  );
  const [handoffLabel, setHandoffLabel] = useState(
    terminal?.handoffLabel ?? '',
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const request = playback.promotionRequest;
  if (!request) return null;
  const chooseCompensation = (selected: boolean) => {
    setCompensation(selected);
    setError('');
  };
  return (
    <form
      id={formId}
      aria-labelledby={id}
      className="flex w-full flex-col gap-2 rounded-lg border border-border p-3"
      onFocus={() => {
        if (playback.isPlaying) playback.togglePlaying();
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        if (submitting) return;
        const data = new FormData(event.currentTarget);
        const value = (name: string) => String(data.get(name) ?? '').trim();
        const branch = crypto.randomUUID();
        if (!compensation && !remedy) return;
        setError('');
        setSubmitting(true);
        try {
          await playback.promoteBreachOutcome({
            requestRef: request.id,
            condition: value('condition'),
            outcome:
              !compensation && remedy
                ? {
                    kind: 'terminal_escalation',
                    remedyKind: remedy,
                    handoff: {
                      id: `evidence.handoff-${branch}`,
                      name:
                        terminal?.remedyKind === remedy
                          ? terminal.handoffName
                          : handoffNames[remedy],
                      label: value('handoffLabel'),
                      responsibleRoleRef: value('handoffRole') || undefined,
                    },
                  }
                : {
                    kind: 'compensation_pair',
                    request: {
                      id: `request.compensation-${branch}`,
                      name:
                        pair?.request.name ??
                        `Compensation Request for ${request.name}`,
                      label: value('requestLabel'),
                      fulfillmentAction: value('action') || undefined,
                      deadlineMeaning: value('deadline') || undefined,
                      responsibleRoleRef: value('requestRole') || undefined,
                    },
                    confirmation: {
                      id: `confirmation.compensation-${branch}`,
                      name:
                        pair?.confirmation.name ??
                        `Compensation Confirmation for ${request.name}`,
                      label: value('confirmationLabel'),
                      responsibleRoleRef:
                        value('confirmationRole') || undefined,
                    },
                  },
          });
        } catch (cause) {
          setError(outcomeError(cause));
        } finally {
          setSubmitting(false);
        }
      }}
    >
      <h3 id={id} className="font-medium">
        固化违约分支
      </h3>
      {extractedDraft ? (
        <div>
          <h4 className="font-medium">AI 对故事的理解</h4>
          <p>{extractedDraft.storySummary}</p>
        </div>
      ) : (
        <p className="text-muted-foreground">
          填写双方已确认的触发条件和处置约定。
        </p>
      )}
      <fieldset disabled={submitting} className="flex min-w-0 flex-col gap-2">
        <legend className="sr-only">处置约定</legend>
        <p>原履约请求：{request.label}</p>
        <TextField
          name="condition"
          label="已确认的触发条件"
          initial={extractedDraft?.condition}
          required
        />
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-1">处置方式</legend>
          <OutcomeChoice
            label="约定履约补救"
            description="约定补交、展期或支付滞纳金，并记录如何确认补救完成。"
            checked={compensation}
            onSelect={() => chooseCompensation(true)}
          />
          <OutcomeChoice
            label="启动终极救济"
            description="按约定解除合同，或将争议移交仲裁机构、法院。"
            checked={!compensation}
            onSelect={() => chooseCompensation(false)}
          />
        </fieldset>
        {compensation ? (
          <>
            <TextField
              name="requestLabel"
              label="补救请求名称"
              initial={pair?.request.label}
              required
            />
            <RoleField
              name="requestRole"
              label="补救请求方"
              initial={pair?.request.responsibleRoleRef}
              roles={playback.availableRoles}
            />
            <TextField
              name="action"
              label="约定履约动作"
              initial={pair?.request.fulfillmentAction}
            />
            <TextField
              name="deadline"
              label="截止期限含义"
              initial={pair?.request.deadlineMeaning}
            />
            <TextField
              name="confirmationLabel"
              label="补救确认名称"
              initial={pair?.confirmation.label}
              required
            />
            <RoleField
              name="confirmationRole"
              label="出具确认方"
              initial={pair?.confirmation.responsibleRoleRef}
              roles={playback.availableRoles}
            />
          </>
        ) : (
          <>
            <Label htmlFor={id + '-remedy'}>救济方式</Label>
            <SelectField
              placeholder="选择已约定的方式"
              id={id + '-remedy'}
              name="remedy"
              value={remedy}
              required
              onValueChange={(nextValue) => {
                const selected = TERMINAL_REMEDY_KINDS.find(
                  (kind) => kind === nextValue,
                );
                if (!selected) return;
                if (
                  !handoffLabel ||
                  (remedy &&
                    handoffLabel ===
                      TERMINAL_REMEDY_LABELS[remedy] + '移交凭证')
                )
                  setHandoffLabel(
                    TERMINAL_REMEDY_LABELS[selected] + '移交凭证',
                  );
                setRemedy(selected);
              }}
            >
              <SelectItem value="" disabled>
                选择已约定的方式
              </SelectItem>
              {TERMINAL_REMEDY_KINDS.map((option) => (
                <SelectItem key={option} value={option}>
                  {TERMINAL_REMEDY_LABELS[option]}
                </SelectItem>
              ))}
            </SelectField>
            <Label htmlFor={id + '-handoff'}>移交凭证名称</Label>
            <Input
              id={id + '-handoff'}
              name="handoffLabel"
              required
              pattern=".*\S.*"
              value={handoffLabel}
              onChange={(event) => setHandoffLabel(event.target.value)}
            />
            <RoleField
              name="handoffRole"
              label="移交责任方"
              initial={terminal?.responsibleRoleRef}
              roles={playback.availableRoles}
            />
          </>
        )}
        <Button type="submit" variant="default" className="self-start">
          {extractedDraft
            ? '确认并固化分支'
            : compensation
              ? '保存补救分支'
              : '保存救济分支'}
        </Button>
      </fieldset>
      {error ? (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
};

export const BreachOutcomeDisclosure = ({
  playback,
  initiallyExpanded,
  extractedDraft,
}: {
  playback: StoryPlaybackController;
  initiallyExpanded: boolean;
  extractedDraft?: OutcomeDraft;
}) => {
  const id = useId();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  return (
    <div className="flex flex-col items-start gap-2 border-t border-border pt-3">
      <Button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => {
          if (!expanded && playback.isPlaying) playback.togglePlaying();
          setExpanded(!expanded);
        }}
      >
        {expanded
          ? '收起分支表单'
          : extractedDraft
            ? '展开草案复核'
            : '手工填写处置约定'}
      </Button>
      <div id={id} hidden={!expanded} className="w-full">
        <BreachOutcomeForm
          formId={`${id}-form`}
          playback={playback}
          extractedDraft={extractedDraft}
        />
      </div>
    </div>
  );
};
